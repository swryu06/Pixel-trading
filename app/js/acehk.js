// 👔 v228.46 승우 Haiku (대표님 결정: "1.5 이상은 하이쿠 아주 깊게")
//  회의 매수 결재(승우)를 Fable 대신 Haiku 5.5 로: 화면 코드 점수(fabtier ftShown · 소수 둘째 자리) < 1.5 → 'high' 깊게 · ≥ 1.5 → 'max' 아주 깊게
//   · 점수 없음 → 깊게 · 1점 이하는 lowcut 이 원래 AI 를 안 부름 (그래도 부르면 깊게)
//   · 적용: 회의 결재(🎲 표본 감사 포함) · 대기 작전 도착 결재 · 눌림 재확인 (승우 복기·교훈 등 다른 일은 그대로)
//   · ⚙ agentModels.ACE 를 무엇으로 두든 aceHk 'on' 이면 이 규칙 · 'off' 면 예전(설정 모델 + Fable 점수별 깊이)
//  Haiku 는 생각을 adaptive 로 켬 (max 에선 생각 끄기 못 함) · 생각도 max_tokens 에 셈 → 깊게 16000 · 아주 깊게 32000
//  ⏱ 회의가 멈추지 않게: 깊게 120초 · 아주 깊게 180초 (SDK 재시도 없음) → 아주 깊게가 시간 초과·잘림이면 깊게로 한 번 더 → 그래도 실패면 예전 실패 길
//  💸 값: Haiku 5.5 $0.10 / $0.50 (입력 10만 토큰 넘으면 $0.50 / $2.50 · llm.js PRICES·LONG_PRICES 그대로 셈)
//  ↩ 자동 복귀: Haiku 승우가 결재한 실전(live) 닫힌 거래 최근 10건 합 < 0 이고 평균이 그 전 Fable 승우 거래 최근 20건 평균보다 나쁘면 3일 Fable → 다시 Haiku (그 뒤 거래만 셈)
import { load, save } from './store.js';
import { ftShown, ftText } from './fabtier.js';

export const AH = Object.freeze({
  model: 'claude-haiku-5-5', lo: 1.5, n: 10, base: 20, offDays: 3, keep: 300,
  maxTok: Object.freeze({ high: 16000, max: 32000 }), tmo: Object.freeze({ high: 120e3, max: 180e3 }),
  st: 'aceHkSt', log: 'aceHkLog',
});
export const AH_KO = Object.freeze({ high: '깊게', max: '아주 깊게' });
export const AH_KEY = Object.freeze({ high: 'h', max: 'x' });
// 💸 한 번 어림 (원): 회의 자료 ≈ 2천 토큰 + 캐시 읽기 + 생각(깊게 ≈ 3천 · 아주 깊게 ≈ 8천 토큰) · 1달러 ≈ 1450원
export const AH_KRW = Object.freeze({ high: 3, max: 8 });
const fin = Number.isFinite;
// 시간 초과 (llm.js isTimeoutErr 와 같은 판정 · 서버 화면 쪽이 llm.js 를 안 읽게 따로)
export const ahTimeout = e => !e?.status && (e?.name === 'APIConnectionTimeoutError' || /timed? ?out/i.test(e?.message || ''));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');

export const ahMode = cfg => (cfg?.aceHk === 'off' ? 'off' : 'on');
export const ahState = () => { try { const s = load(AH.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const ahLog = () => { try { const a = load(AH.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
export const ahRest = (now = Date.now(), st = ahState()) => st.ph === 'rest' && fin(st.until) && now < st.until;
// 이번 결재를 Haiku 로 하나 (⚙ 켬 · 쉬는 중 아님)
export const ahUse = (cfg, now = Date.now(), st = ahState()) => ahMode(cfg) === 'on' && !ahRest(now, st);

// 점수 → 깊이 (보이는 값으로만 · 1.49 깊게 · 1.5 아주 깊게 · 없음 깊게)
export function ahEffort(cs) { const s = ftShown(cs); return s != null && s >= AH.lo ? 'max' : 'high'; }
export function ahPick(b) {
  const cs = b && typeof b === 'object' ? b.cs : undefined, effort = ahEffort(cs);
  return { effort, key: AH_KEY[effort], maxTokens: AH.maxTok[effort], timeoutMs: AH.tmo[effort], shown: ftShown(cs), cs };
}
export const ahHead = (effort, cs) => `👔 승우 Haiku ${AH_KO[effort] || AH_KO.high} (점수 ${ftText(cs)})`;

// 🧠 결재 한 번: Haiku · adaptive 생각 · 점수별 effort · 이 요청만 시간 초과
//  아주 깊게가 시간 초과·잘림 → 깊게로 한 번 더 (앞 요청 값도 셈) · 그 밖 오류는 그대로 던짐 (부른 쪽 실패 길)
export async function ahAsk(llm, req, pk) {
  const { tierEffort, ...base } = req || {}; // Fable 깊이 칸은 안 씀
  const go = e => llm.ask({ ...base, model: AH.model, think: 'adaptive', effort: e, maxTokens: AH.maxTok[e], timeoutMs: AH.tmo[e] });
  let usd = 0;
  try { const r = await go(pk.effort); return { ...r, usd: +r?.usd || 0, ah: pk.effort }; }
  catch (e) {
    usd += +e?.usd || 0;
    if (pk.effort !== 'max' || !(ahTimeout(e) || /응답이 잘림/.test(String(e?.message || '')))) throw e;
    try { const r = await go('high'); return { ...r, usd: usd + (+r?.usd || 0), ah: 'high', down: 1 }; }
    catch (e2) { try { e2.usd = usd + (+e2?.usd || 0); } catch { /* 읽기 전용 */ } throw e2; }
  }
}

// 📒 Haiku 승우가 답한 결재 기록 (회의 번호 + 코인 → 거래와 이음 · 산 것만 거래가 생김)
export function ahMark(row, now = Date.now()) {
  if (!row?.m) return;
  try { const a = ahLog(); a.push({ at: now, m: row.m, ...(Number.isInteger(row.mno) && row.mno > 0 ? { mno: row.mno } : {}), e: AH_KEY[row.e] || 'h', ...(fin(row.cs) ? { cs: r2(row.cs) } : {}) }); save(AH.log, a.slice(-AH.keep)); } catch { /* 기록만 */ }
}
const live = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno);
const tms = t => Date.parse(t?.at) || 0;
const keysOf = (log, from = 0) => new Set((log || []).filter(x => x && x.at >= (from || 0) && Number.isInteger(x.mno)).map(x => `${x.mno}|${x.m}`));
// Haiku 승우 거래 (실전 · 닫힘 · from 뒤) → 전부 { n, sum, mean } · 최근 n 건 { rn, rsum, rmean }
export function ahTrades(trades = [], log = ahLog(), { from = 0, n = AH.n } = {}) {
  const ks = keysOf(log, from);
  const T = (trades || []).filter(t => live(t) && ks.has(`${t.mno}|${t.market}`) && !(tms(t) < (from || 0))).sort((a, b) => tms(a) - tms(b));
  const R = T.slice(-n), s = a => a.reduce((x, t) => x + +t.pct, 0);
  return { n: T.length, sum: r2(s(T)), mean: T.length ? r2(s(T) / T.length) : null, rn: R.length, rsum: r2(s(R)), rmean: R.length ? r2(s(R) / R.length) : null };
}
// 그 전 Fable 승우 거래 (실전 · 깊이 글자 aT 가 있는 = AI 승우가 결재 · Haiku 기록 아님) 최근 20건 평균
export function ahBase(trades = [], log = ahLog(), n = AH.base) {
  const ks = keysOf(log, 0);
  const T = (trades || []).filter(t => live(t) && /^[clmhx]$/.test(t.aT || '') && !ks.has(`${t.mno}|${t.market}`)).sort((a, b) => tms(a) - tms(b)).slice(-n);
  return { n: T.length, mean: T.length ? r2(T.reduce((x, t) => x + +t.pct, 0) / T.length) : null };
}
// 되돌릴까: 최근 10건 합 < 0 이고 평균이 Fable 평균보다 나쁨 (Fable 기록이 없으면 0 과 비교)
export function ahRevertOk(r, b) { return !!r && r.rn >= AH.n && r.rsum < 0 && fin(r.rmean) && r.rmean < (fin(b?.mean) ? b.mean : 0); }
// 🔁 점검 (회의마다): 되돌리면 { say } 한 번 · 3일 지나면 다시 Haiku (그 뒤 거래만)
export function ahTick(cfg, trades, now = Date.now()) {
  if (ahMode(cfg) === 'off') return null;
  const st = ahState();
  if (ahRest(now, st)) return null;
  if (st.ph === 'rest') { save(AH.st, { ...st, ph: 'on', from: st.until }); return null; }
  let T = []; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; }
  const r = ahTrades(T, ahLog(), { from: st.from || 0 }), b = ahBase(T);
  if (!ahRevertOk(r, b)) return null;
  const until = now + AH.offDays * 86400e3;
  save(AH.st, { ...st, ph: 'rest', until, offAt: now, sum: r.rsum, mean: r.rmean, base: b.mean });
  return { until, say: `↩ 👔 승우 Haiku 결재 최근 ${AH.n}건 합 ${pc(r.rsum)} · 평균 ${pc(r.rmean)} < Fable 평균 ${pc(fin(b.mean) ? b.mean : 0)} → ${AH.offDays}일 Fable 로 돌아가요 (${md(until)} 뒤 다시 Haiku)` };
}

// ☁️ 서버 → 폰 (화면용 · 작은 칸)
export function ahSlim(trades = [], now = Date.now(), st = ahState(), log = ahLog()) {
  const r = ahTrades(trades, log, { from: st.from || 0 }), last = log.at(-1);
  return { ph: ahRest(now, st) ? 'rest' : 'on', ...(fin(st.until) ? { until: st.until } : {}), n: r.n, sum: r.sum, ...(last ? { e: last.e === 'x' ? 'x' : 'h', ...(fin(last.cs) ? { cs: last.cs } : {}) } : {}) };
}
export const ahIn = M => (M && typeof M === 'object' ? { ph: M.ph === 'rest' ? 'rest' : 'on', ...(fin(+M.until) ? { until: +M.until } : {}), n: Math.max(0, Math.round(+M.n || 0)), sum: fin(+M.sum) ? +M.sum : 0, ...(M.e === 'x' || M.e === 'h' ? { e: M.e } : {}), ...(fin(+M.cs) ? { cs: +M.cs } : {}) } : null);
// 회의 노트 · 승우 카드 한 줄: "👔 승우 Haiku 아주 깊게 (점수 2.1) · Haiku 결재 n건 합계 y%"
export function ahSay(effort, cs, trades = [], st = ahState(), log = ahLog()) {
  let r = { n: 0, sum: 0 }; try { r = ahTrades(trades, log, { from: st.from || 0 }); } catch { /* 숫자만 */ }
  return `${ahHead(effort, cs)} · Haiku 결재 ${r.n}건 합계 ${pc(r.sum)}`;
}
// 📋 장치 현황판 한 줄 (sv: 서버 모드 폰이 받은 값)
export function ahLine(cfg, trades = [], now = Date.now(), sv = null) {
  if (ahMode(cfg) === 'off') return '👔 승우 Haiku: ⚙ 끔 (설정 모델 + 점수별 깊이)';
  const s = sv ? ahIn(sv) : ahSlim(trades, now);
  const lastE = s.e === 'x' ? 'max' : s.e === 'h' ? 'high' : null;
  const head = lastE ? ahHead(lastE, s.cs) : `👔 승우 Haiku 깊게/아주 깊게 (점수 ${AH.lo} 기준)`;
  const rest = s.ph === 'rest' ? ` · ↩ 손해라 Fable 로 쉬는 중${fin(s.until) ? ` ~${md(s.until)}` : ''}` : '';
  return `${head} · Haiku 결재 ${s.n}건 합계 ${pc(s.sum)}${rest} · ${AH.lo} 아래 깊게(≈${AH_KRW.high}원) · 이상 아주 깊게(≈${AH_KRW.max}원) · 최근 ${AH.n}건 합 < 0 이고 Fable 평균보다 나쁘면 ${AH.offDays}일 Fable`;
}
// 👤 승우 카드 짧은 줄 · 🔧 v228.46 검사: Fable 로 쉬는 중이면 Haiku 라고 안 씀
export function ahCard(cfg, trades = [], now = Date.now(), sv = null) {
  if (ahMode(cfg) === 'off') return '';
  const s = sv ? ahIn(sv) : ahSlim(trades, now);
  if (s?.ph === 'rest') return `👔 승우 Fable 결재 (Haiku 손해라 쉬는 중${fin(s.until) ? ` ~${md(s.until)}` : ''}) · Haiku 결재 ${s.n}건 합계 ${pc(s.sum)}`;
  return ahLine(cfg, trades, now, sv).split(' · ').slice(0, 2).join(' · ');
}
export const ahHtml = (cfg, trades, now = Date.now(), sv = null) => { try { return `<p class="note acehk">${esc(ahLine(cfg, trades, now, sv))}</p>`; } catch { return ''; } };
