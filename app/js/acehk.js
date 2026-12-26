// 👔 v228.46 승우 Haiku → 🔀 v228.79 승우 섞어 쓰기 (대표님 결정: "1.5까지 하이쿠 아주깊게 1.5 이상 소넷 5.6 보통")
//  ⚡ v228.87 (대표님: "승우 하이쿠 아주깊게를 xhigh로") Haiku 쪽 아주 깊게 → 매우 깊게(xhigh) · 16000 토큰 · 90초 (더 빠르게) · Sonnet 쪽은 그대로
//   · 갈래 이름 hk · 기록 글자 x 그대로 → 지금까지 쌓인 Haiku 결재 수·합계·자동 복귀 10건 창은 안 지움 (예전 아주 깊게 기록도 같은 Haiku 칸에 셈)
//  회의 매수 결재(승우)를 Fable 대신: 화면 코드 점수(fabtier ftShown · 소수 둘째 자리) < 1.5 → Haiku 5.5 'xhigh' 매우 깊게 · ≥ 1.5 → Sonnet 5.6 'medium' 보통
//   · 점수 없음 → Haiku 매우 깊게 · 1점 이하는 lowcut 이 원래 AI 를 안 부름 (그래도 부르면 Haiku)
//   · 적용: 회의 결재(🎲 표본 감사 포함) · 대기 작전 도착 결재 · 눌림 재확인 (승우 복기·교훈 등 다른 일은 그대로)
//   · ⚙ agentModels.ACE 를 무엇으로 두든 aceHk 'on' 이면 이 규칙 · 'off' 면 예전(설정 모델 + Fable 점수별 깊이)
//  생각은 둘 다 adaptive (budget_tokens·temperature 안 보냄) · 깊이는 output_config.effort · 생각도 max_tokens 에 셈 → Haiku 매우 깊게 16000 · Sonnet 보통 16000
//  ⏱ 회의가 멈추지 않게: Haiku 매우 깊게 90초 · Sonnet 보통 150초 (SDK 재시도 없음) → 시간 초과·잘림이면 Haiku 깊게(60초)로 딱 한 번 더 → 그래도 실패면 예전 실패 길
//  💸 값: Haiku 5.5 $0.10 / $0.50 (입력 10만 토큰 넘으면 $0.50 / $2.50) · Sonnet 5.6 $2 / $10 (llm.js PRICES·LONG_PRICES 그대로 셈 · 장부는 ACE)
//  ↩ 자동 복귀: 섞어 쓴 승우가 결재한 실전(live) 닫힌 거래 최근 10건 합(두 모델 합쳐) < 0 이고 평균이 그 전 Fable 승우 거래 최근 20건 평균보다 나쁘면 3일 Fable → 다시 섞어 쓰기 (그 뒤 거래만 셈)
//  📋 현황판: 모델별(Haiku · Sonnet) 결재 수·합계 따로
import { load, save } from './store.js';
import { ftShown, ftText } from './fabtier.js';

export const AH = Object.freeze({
  model: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-6', lo: 1.5, n: 10, base: 20, offDays: 3, keep: 300,
  maxTok: Object.freeze({ high: 16000, xhigh: 16000, medium: 16000 }), tmo: Object.freeze({ high: 60e3, xhigh: 90e3, medium: 150e3 }),
  st: 'aceHkSt', log: 'aceHkLog',
});
// 🔀 v228.79 두 갈래: hk = Haiku 매우 깊게 (v228.87 · 점수 < 1.5 · 없음) · sn = Sonnet 5.6 보통 (점수 ≥ 1.5)
export const AH_ARM = Object.freeze({
  hk: Object.freeze({ model: AH.model, effort: 'xhigh', key: 'x' }),
  sn: Object.freeze({ model: AH.sonnet, effort: 'medium', key: 's' }),
});
export const AH_KO = Object.freeze({ high: '깊게', xhigh: '매우 깊게', medium: '보통' });
export const AH_KEY = Object.freeze({ high: 'h', xhigh: 'x', medium: 's' });
// 기록 글자 → 이름 (h: 예전·한 번 더 Haiku 깊게 · x: Haiku 매우 깊게 (v228.86 까지는 아주 깊게 · 같은 칸) · s: Sonnet 5.6 보통) · 모르는 값은 x
export const AH_NAME = Object.freeze({ h: 'Haiku 깊게', x: 'Haiku 매우 깊게', s: 'Sonnet 5.6 보통' });
const keyOf = e => (e in AH_NAME ? e : AH_KEY[e] || 'x');
export const ahArmOf = e => (keyOf(e) === 's' ? 'sn' : 'hk');
// 💸 한 번 어림 (원) · 1달러 ≈ 1450원
//  hk: Haiku 매우 깊게 최악 = 입력 ≈ 2천 토큰 × $0.1 + 출력 16000 토큰 전부 × $0.5 (llm.js PRICES) = $0.0082 ≈ 12원
//  sn: Sonnet 보통 = 회의 자료 ≈ 2천 토큰 + 캐시 읽기 + 생각 ≈ 1.5천 토큰 ≈ 30원
export const AH_KRW = Object.freeze({ hk: 12, sn: 30 });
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
// 이번 결재를 섞어 쓰기로 하나 (⚙ 켬 · 쉬는 중 아님)
export const ahUse = (cfg, now = Date.now(), st = ahState()) => ahMode(cfg) === 'on' && !ahRest(now, st);

// 점수 → 갈래 (보이는 값으로만 · 1.49 Haiku · 1.5 Sonnet · 없음 Haiku)
export function ahArm(cs) { const s = ftShown(cs); return s != null && s >= AH.lo ? 'sn' : 'hk'; }
export function ahEffort(cs) { return AH_ARM[ahArm(cs)].effort; }
//  💸 cheap: 오늘 AI 예산(또는 진짜 하루 상한)을 다 쓴 뒤에도 결재가 불리면 비싼 Sonnet 대신 Haiku 매우 깊게 (회의는 안 막음)
export function ahPick(b, { cheap = false } = {}) {
  const cs = b && typeof b === 'object' ? b.cs : undefined, arm = cheap ? 'hk' : ahArm(cs), { model, effort, key } = AH_ARM[arm];
  return { arm, model, effort, key, maxTokens: AH.maxTok[effort], timeoutMs: AH.tmo[effort], shown: ftShown(cs), cs, ...(cheap && ahArm(cs) === 'sn' ? { cheap: 1 } : {}) };
}
// 머리 한 줄 (기록 글자 h/x/s 또는 깊이 high/xhigh/medium)
export const ahHead = (e, cs) => `👔 승우 ${AH_NAME[keyOf(e)]} (점수 ${ftText(cs)})`;

// 🧠 결재 한 번: 점수별 모델·깊이 · adaptive 생각 · 이 요청만 시간 초과
//  시간 초과·잘림 → Haiku 깊게(60초)로 딱 한 번 더 (앞 요청 값도 셈 · 또 실패면 던짐 · 돌지 않음) · 그 밖 오류는 그대로 던짐 (부른 쪽 실패 길)
//  답: ah = 기록 글자 (x · s · h) · arm = 첫 갈래 (hk · sn) · model = 실제 답한 모델
export async function ahAsk(llm, req, pk) {
  const { tierEffort, ...base } = req || {}; // Fable 깊이 칸은 안 씀
  const p = pk && AH_ARM[pk.arm] ? pk : ahPick({});
  const go = (model, e) => llm.ask({ ...base, model, think: 'adaptive', effort: e, maxTokens: AH.maxTok[e], timeoutMs: AH.tmo[e] });
  let usd = 0;
  try { const r = await go(p.model, p.effort); return { ...r, usd: +r?.usd || 0, ah: p.key, arm: p.arm }; }
  catch (e) {
    usd += +e?.usd || 0;
    if (!(ahTimeout(e) || /응답이 잘림/.test(String(e?.message || '')))) throw e;
    try { const r = await go(AH.model, 'high'); return { ...r, usd: usd + (+r?.usd || 0), ah: 'h', arm: p.arm, down: 1 }; }
    catch (e2) { try { e2.usd = usd + (+e2?.usd || 0); } catch { /* 읽기 전용 */ } throw e2; }
  }
}

// 📒 섞어 쓴 승우가 답한 결재 기록 (회의 번호 + 코인 → 거래와 이음 · 산 것만 거래가 생김)
export function ahMark(row, now = Date.now()) {
  if (!row?.m) return;
  try { const a = ahLog(); a.push({ at: now, m: row.m, ...(Number.isInteger(row.mno) && row.mno > 0 ? { mno: row.mno } : {}), e: keyOf(row.e), ...(fin(row.cs) ? { cs: r2(row.cs) } : {}) }); save(AH.log, a.slice(-AH.keep)); } catch { /* 기록만 */ }
}
const live = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno);
const tms = t => Date.parse(t?.at) || 0;
const keysOf = (log, from = 0) => new Map((log || []).filter(x => x && x.at >= (from || 0) && Number.isInteger(x.mno)).map(x => [`${x.mno}|${x.m}`, x.e]));
// 섞어 쓴 승우 거래 (실전 · 닫힘 · from 뒤) → 전부 { n, sum, mean } · 최근 n 건 { rn, rsum, rmean } (두 모델 합쳐) · 모델별 { hk, sn: { n, sum } }
export function ahTrades(trades = [], log = ahLog(), { from = 0, n = AH.n } = {}) {
  const ks = keysOf(log, from);
  const T = (trades || []).filter(t => live(t) && ks.has(`${t.mno}|${t.market}`) && !(tms(t) < (from || 0))).sort((a, b) => tms(a) - tms(b));
  const R = T.slice(-n), s = a => a.reduce((x, t) => x + +t.pct, 0);
  const by = arm => { const A = T.filter(t => ahArmOf(ks.get(`${t.mno}|${t.market}`)) === arm); return { n: A.length, sum: r2(s(A)) }; };
  return { n: T.length, sum: r2(s(T)), mean: T.length ? r2(s(T) / T.length) : null, rn: R.length, rsum: r2(s(R)), rmean: R.length ? r2(s(R) / R.length) : null, hk: by('hk'), sn: by('sn') };
}
// 그 전 Fable 승우 거래 (실전 · 깊이 글자 aT 가 있는 = AI 승우가 결재 · 섞어 쓰기 기록 아님) 최근 20건 평균
export function ahBase(trades = [], log = ahLog(), n = AH.base) {
  const ks = keysOf(log, 0);
  const T = (trades || []).filter(t => live(t) && /^[clmhx]$/.test(t.aT || '') && !ks.has(`${t.mno}|${t.market}`)).sort((a, b) => tms(a) - tms(b)).slice(-n);
  return { n: T.length, mean: T.length ? r2(T.reduce((x, t) => x + +t.pct, 0) / T.length) : null };
}
// 되돌릴까: 최근 10건(두 모델 합쳐) 합 < 0 이고 평균이 Fable 평균보다 나쁨 (Fable 기록이 없으면 0 과 비교)
export function ahRevertOk(r, b) { return !!r && r.rn >= AH.n && r.rsum < 0 && fin(r.rmean) && r.rmean < (fin(b?.mean) ? b.mean : 0); }
// 🔁 점검 (회의마다): 되돌리면 { say } 한 번 · 3일 지나면 다시 섞어 쓰기 (그 뒤 거래만)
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
  return { until, say: `↩ 👔 승우 Haiku+Sonnet 결재 최근 ${AH.n}건 합 ${pc(r.rsum)} · 평균 ${pc(r.rmean)} < Fable 평균 ${pc(fin(b.mean) ? b.mean : 0)} → ${AH.offDays}일 Fable 로 돌아가요 (${md(until)} 뒤 다시 Haiku+Sonnet)` };
}

// ☁️ 서버 → 폰 (화면용 · 작은 칸)
const armIn = a => ({ n: Math.max(0, Math.round(+a?.n || 0)), sum: fin(+a?.sum) ? +a.sum : 0 });
export function ahSlim(trades = [], now = Date.now(), st = ahState(), log = ahLog()) {
  const r = ahTrades(trades, log, { from: st.from || 0 }), last = log.at(-1);
  return { ph: ahRest(now, st) ? 'rest' : 'on', ...(fin(st.until) ? { until: st.until } : {}), n: r.n, sum: r.sum, hk: r.hk, sn: r.sn, ...(last ? { e: keyOf(last.e), ...(fin(last.cs) ? { cs: last.cs } : {}) } : {}) };
}
export const ahIn = M => (M && typeof M === 'object' ? { ph: M.ph === 'rest' ? 'rest' : 'on', ...(fin(+M.until) ? { until: +M.until } : {}), n: Math.max(0, Math.round(+M.n || 0)), sum: fin(+M.sum) ? +M.sum : 0, ...(M.hk && typeof M.hk === 'object' ? { hk: armIn(M.hk) } : {}), ...(M.sn && typeof M.sn === 'object' ? { sn: armIn(M.sn) } : {}), ...(M.e in AH_NAME ? { e: M.e } : {}), ...(fin(+M.cs) ? { cs: +M.cs } : {}) } : null);
// 모델별 꼬리: "(Haiku 2건 +0.8% / Sonnet 1건 +0.4%)"
const armTail = s => (s?.hk || s?.sn ? ` (Haiku ${s.hk?.n || 0}건 ${pc(s.hk?.sum || 0)} / Sonnet ${s.sn?.n || 0}건 ${pc(s.sn?.sum || 0)})` : '');
// 회의 노트 · 승우 카드 한 줄: "👔 승우 Sonnet 5.6 보통 (점수 2.1) · 결재 n건 합계 y% (Haiku … / Sonnet …)"
export function ahSay(e, cs, trades = [], st = ahState(), log = ahLog()) {
  let r = { n: 0, sum: 0 }; try { r = ahTrades(trades, log, { from: st.from || 0 }); } catch { /* 숫자만 */ }
  return `${ahHead(e, cs)} · 결재 ${r.n}건 합계 ${pc(r.sum)}${armTail(r)}`;
}
// 📋 장치 현황판 한 줄 (sv: 서버 모드 폰이 받은 값)
export function ahLine(cfg, trades = [], now = Date.now(), sv = null) {
  if (ahMode(cfg) === 'off') return '👔 승우 Haiku+Sonnet: ⚙ 끔 (설정 모델 + 점수별 깊이)';
  const s = sv ? ahIn(sv) : ahSlim(trades, now);
  const head = s.e ? ahHead(s.e, s.cs) : `👔 승우 Haiku+Sonnet (점수 ${AH.lo} 기준)`;
  const rest = s.ph === 'rest' ? ` · ↩ 손해라 Fable 로 쉬는 중${fin(s.until) ? ` ~${md(s.until)}` : ''}` : '';
  return `${head} · 결재 ${s.n}건 합계 ${pc(s.sum)}${armTail(s)}${rest} · ${AH.lo} 아래 Haiku 매우 깊게(≈${AH_KRW.hk}원) · 이상 Sonnet 5.6 보통(≈${AH_KRW.sn}원) · 최근 ${AH.n}건 합 < 0 이고 Fable 평균보다 나쁘면 ${AH.offDays}일 Fable`;
}
// 👤 승우 카드 짧은 줄 · 🔧 v228.46 검사: Fable 로 쉬는 중이면 Haiku·Sonnet 이라고 안 씀
export function ahCard(cfg, trades = [], now = Date.now(), sv = null) {
  if (ahMode(cfg) === 'off') return '';
  const s = sv ? ahIn(sv) : ahSlim(trades, now);
  if (s?.ph === 'rest') return `👔 승우 Fable 결재 (Haiku+Sonnet 손해라 쉬는 중${fin(s.until) ? ` ~${md(s.until)}` : ''}) · 결재 ${s.n}건 합계 ${pc(s.sum)}${armTail(s)}`;
  return ahLine(cfg, trades, now, sv).split(' · ').slice(0, 2).join(' · ');
}
export const ahHtml = (cfg, trades, now = Date.now(), sv = null) => { try { return `<p class="note acehk">${esc(ahLine(cfg, trades, now, sv))}</p>`; } catch { return ''; } };
