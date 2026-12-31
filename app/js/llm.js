// Claude 호출 (공식 SDK를 폰 브라우저에서 직접 사용). 키는 폰에만 있습니다.
import { Anthropic } from '../vendor/anthropic.mjs';
import { linkOk, linkSeen } from './links.js'; // 🔌 v170 불빛 기록만 (키는 안 남김)
import { srvView } from './store.js'; // ☁️ v228 서버 모드 (보기만 폰)
import { ngTrack } from './numground.js'; // 📏 v206 직원별 수치 근거 비율 (기록만)

// $/백만 토큰 (입력, 출력). 웹 검색은 1,000회당 약 $10 (추정).
export const PRICES = {
  'claude-fable-5-2': [8, 40], // 🧠 승우(최종 결정) 업그레이드용: 가장 똑똑함, Opus 의 2배 값. 생각은 늘 켜짐(끌 수 없음)
  'claude-opus-5-6': [4, 20], // 🧠 v226.17 승우 기본 (Opus 5.5 와 같은 값 · 캐시 읽기 $0.20)
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-6': [2, 10], // 🧠 v226.17 Sonnet 직원 기본 (Sonnet 5.5 와 같은 값)
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};
const SEARCH_USD = 0.01;
// Claude 검색이 들어갈 수 없는 사이트(검색 로봇 차단). 오류가 나면 여기에 모아 두고 빼고 다시 검색
export const BLOCKED_DOMAINS = new Set();
const dropBlocked = tools => tools?.map(t => t.allowed_domains ? { ...t, allowed_domains: t.allowed_domains.filter(d => !BLOCKED_DOMAINS.has(d)) } : t);
export function blockedFrom(msg) {
  const m = String(msg || '').match(/not accessible to our user agent:\s*\[([^\]]*)\]/);
  return m ? [...m[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(x => x[1] || x[2]) : [];
}

// 💾 캐시 값: 읽기는 Opus·Sonnet 5.5·5.6 이 입력값의 5%, 그 밖 10%. 저장은 5분짜리 1.25배, 1시간짜리 2배. 📦 Batch(늦게 받기)는 전부 반값
export const cacheReadX = model => /^claude-fable-5-2/.test(model) ? 0.025 : /^claude-(opus|sonnet)-5-[56]/.test(model) ? 0.05 : 0.1; // Fable 캐시 읽기 $0.20 (입력 $8 의 2.5%)
// 🧠 Fable 은 같은 effort 에서 더 오래 생각함 → 스캘핑 결재가 늦지 않게 한 단계 낮춰 보냄 (Opus high ≈ Fable medium)
export const FABLE_STEP = { max: 'high', xhigh: 'high', high: 'medium' };
export const isFable = model => /^claude-fable/.test(model || '');
// 🧠 v226.34 승우 점수별 생각 깊이 (fabtier.js): 깊이는 요청 맨 끝 '깊이만 바꾸는 system 메시지'로 → 맨 위 effort 는 늘 EFFORT_PIN (캐시 앞부분이 깊이와 상관없이 같음)
//  이 칸을 거절(400)하면 이번 실행 동안 그 모델엔 안 보내고 맨 위 effort 를 깊이 값으로 (깊이 그대로 · 캐시만 덜 먹음)
//  🔧 v226.34 고침 1: 맨 위는 'high'(가장 깊은 깊이)로 고정 → 깊이 칸은 늘 같거나 낮추기만 (문서: 낮추기는 확실 · 높이기는 큰 폭일 때만 잘 먹음)
//   예전 'medium' 이면 2.5점↑ '약간 깊게'가 medium→high 한 칸 올리기라 실제로는 보통쯤으로 생각할 수 있었음 · 고정 값이라 캐시 앞부분은 그대로
export const EFFORT_PIN = 'high';
export const EFFORT_BETA = 'mid-conversation-output-config-2026-07-01';
export const TIER_EFFORTS = Object.freeze(['low', 'medium', 'high']);
// 🧠 Fable 을 이 API 키로 못 쓰는 경우(데이터 보관 조건·권한 등 400): 이번 실행 동안 Opus 로 대신
export const FABLE_BACKUP = 'claude-opus-5-6'; // (5.6 도 못 쓰면 아래 DOWN56 으로 5.5)
export const fableUnavailable = e => [400, 403, 404].includes(e?.status) && /fable|retention|zero.data|not available|not.found|access|permission/i.test(e?.message || '') && !/credit balance/i.test(e?.message || '');
// 🐇 긴 입력 값 (v170): Haiku 5.5 는 한 요청의 입력(입력 + 캐시 읽기 + 캐시 저장)이 10만 토큰을 넘으면 그 요청 전체가 $0.50 / $2.50
//  (캐시 읽기·저장 값도 같은 배율로 오름 · 10만 이하는 $0.10 / $0.50 그대로)
//  ⚠ 웹 검색처럼 서버 도구가 한 요청 안에서 여러 번 도는 경우 usage 가 합쳐서 와서 실제 한 번 입력보다 커 보일 수 있음
//    → 그때는 비싼 쪽으로 셈 (비용을 적게 보이는 것보다 조금 크게 보이는 쪽이 안전한 추정)
export const LONG_PROMPT = 100_000;
export const LONG_PRICES = Object.freeze({ 'claude-haiku-5-5': [0.5, 2.5] });
export function promptTokens(u = {}) {
  const cc = u?.cache_creation;
  const w = cc ? (cc.ephemeral_5m_input_tokens || 0) + (cc.ephemeral_1h_input_tokens || 0) : (u?.cache_creation_input_tokens || 0);
  return (u?.input_tokens || 0) + (u?.cache_read_input_tokens || 0) + w;
}
export function priceOf(model, u = {}) {
  const long = Object.keys(LONG_PRICES).find(k => String(model || '').startsWith(k));
  if (long && promptTokens(u) > LONG_PROMPT) return LONG_PRICES[long];
  return PRICES[model] || PRICES['claude-opus-5-5'];
}
export function costUSD(model, u = {}, batch = false) {
  const [pi, po] = priceOf(model, u);
  const cc = u.cache_creation, w1h = cc?.ephemeral_1h_input_tokens || 0;
  const w5m = cc ? (cc.ephemeral_5m_input_tokens || 0) : (u.cache_creation_input_tokens || 0);
  const inTok = (u.input_tokens || 0) + w5m * 1.25 + w1h * 2 + (u.cache_read_input_tokens || 0) * cacheReadX(model);
  const searches = u.server_tool_use?.web_search_requests || 0;
  return (inTok / 1e6 * pi + (u.output_tokens || 0) / 1e6 * po) * (batch ? 0.5 : 1) + searches * SEARCH_USD;
}

// 💾 지시문 캐싱: 지시문에서 매번 바뀌는 부분(남은 시간·교훈·후보 숫자)은 dyn() 으로 감싸면 사용자 메시지 앞으로 옮기고,
//  남은 고정 지시문만 system 에 둡니다. 같은 고정 지시문이 1시간 안에 다시 오면 1시간 캐시 표시 → 세 번째부터 5% 값
//  (한 번만 쓰는 지시문엔 표시 안 함: 저장 값 2배만 내고 못 읽으면 손해)
const DYN = '\u2063D\u2063', END = '\u2063E\u2063';
export const dyn = t => t ? DYN + t + END : '';
// 💾 v225.5 가끔만 바뀌는 부분(개인 수칙·교훈·채점 성적·과외·공유 기억): dyn 과 똑같이 [지금 상황]으로 옮김 (다른 직원은 예전과 글자 하나 안 다름)
//  r = 얼마나 드물게 바뀌나 (1 아주 드묾 · 2 거래마다 · 3 채점마다) → 승우 캐시에서 드문 것부터 앞에, 묶음마다 캐시 표시
export const dynS = (t, r = 2) => t ? `\u2063S${r}\u2063` + t + END : '';
// 💾 v225.5 회의마다 켜졌다 꺼졌다 하는 고정 문장(숫자 토론 설명): 승우 캐시에선 캐시 표시 뒤 매번 바뀌는 묶음 맨 앞 (회의 자료보다는 앞 · 그 밖엔 제자리 그대로)
export const late = t => t ? '\u2063L\u2063' + t + END : '';
const MARK = /\u2063(D|S\d|L)\u2063([\s\S]*?)\u2063E\u2063/g;
// 지시문을 고정 · 뒤로 뺄 문장(late) · 옮길 줄(items: 원래 순서, kind D 매번 / S 가끔)로 나눔
export function splitParts(system, inlineLate = false) {
  const items = [], lates = [];
  const stat = String(system || '').replace(MARK, (_, k, t) => {
    if (k === 'L') { if (inlineLate) return t; lates.push(t); return ''; }
    items.push(k === 'D' ? { t, kind: 'D', r: 9 } : { t, kind: 'S', r: +k.slice(1) }); return '';
  }).replace(/\n{2,}/g, '\n');
  return { stat, items, lates };
}
export function splitSystem(system) {
  const { stat, items } = splitParts(system, true);
  return { stat, moved: items.map(x => x.t) };
}
// 💾 v225.5 승우 캐시 시간 고르기 (순수 함수): 같은 고정 지시문을 보낸 시작~시작 간격(분)들로 한 번 부를 때 고정 부분 값의 기대치를 비교
//  5분 캐시: 간격 < 5분이면 읽기(readX) · 아니면 다시 저장 1.25배 / 1시간 캐시: 간격 < 60분이면 읽기 · 아니면 저장 2배 / 캐시 안 씀: 1배
//  보통 간격(가운데 값)이 4.5~55분이고 1시간 쪽이 싸면 '1h', 아니면 '5m' (5분도 늘 놓쳐 1배보다 비싸면 'none': 저장 값만 버림)
export const ACE_TTL = Object.freeze({ minGaps: 3, keep: 12, lo: 4.5, hi: 55, life5: 5, life1h: 60, w5: 1.25, w1h: 2 });
export function chooseTtl(gapsMin, readX = 0.1, P = ACE_TTL) {
  const g = (gapsMin || []).filter(x => Number.isFinite(x) && x >= 0).slice(-P.keep);
  if (g.length < P.minGaps) return { ttl: null, n: g.length, why: '간격 기록 부족' };
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const c5 = avg(g.map(x => x < P.life5 ? readX : P.w5)), c1h = avg(g.map(x => x < P.life1h ? readX : P.w1h));
  const so = [...g].sort((a, b) => a - b), med = so.length % 2 ? so[(so.length - 1) / 2] : (so[so.length / 2 - 1] + so[so.length / 2]) / 2;
  const ttl = med > P.lo && med < P.hi && c1h < c5 && c1h < 1 ? '1h' : c5 < 1 ? '5m' : 'none'; // 🔧 검사: 1시간도 캐시 안 씀(1배)보다 싸야 고름
  return { ttl, n: g.length, med, c5, c1h, why: ttl === '1h' ? `보통 ${med.toFixed(1)}분 간격 → 1시간이 쌈` : ttl === '5m' ? '5분 안에 자주 다시 부름' : '간격이 길어 캐시가 늘 식음' };
}
const GAP_DAY = 24 * 3600e3;
export const CACHE_WINDOW = 55 * 60e3;
// 지시문 지문 (FNV-1a 두 개 + 길이): 긴 지시문 전체를 폰에 저장하지 않으려고
export function fingerprint(t) {
  let a = 0x811c9dc5, b = 0x01000193 ^ t.length;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length.toString(36);
}
// 💾 v228.15 캐시 시간 고르기를 모든 직원에게: 같은 회의의 연달은 요청(강혁·동헌 2.5초 차이 등)은 간격 한 번으로 셈
//  (안 묶으면 0.04분 간격이 섞여 가운데 값이 5분 쪽으로 쏠림)
export const GAP_DUP_MS = 30e3;
// 캐시 표시 (ttl 별) · 한 요청 최대 4개 (API 한도)
export const ccOf = ttl => ttl === '1h' ? { cache_control: { type: 'ephemeral', ttl: '1h' } } : ttl === '5m' ? { cache_control: { type: 'ephemeral' } } : {};
export const MAX_MARKS = 4;
// 표시 개수 세기 (system · messages · tools)
export function countMarks(body) {
  let n = 0;
  const walk = a => { for (const b of Array.isArray(a) ? a : []) if (b?.cache_control) n++; };
  walk(body?.tools); walk(body?.system);
  for (const m of body?.messages || []) walk(m.content);
  return n;
}
// 4개 넘으면 앞쪽부터 뺌 (뒤쪽 표시가 더 긴 앞부분을 덮음 · 지금 만드는 요청은 최대 3개라 안전장치)
export function capMarks(system, messages, max = MAX_MARKS) {
  const all = [...(Array.isArray(system) ? system : []), ...(messages || []).flatMap(m => Array.isArray(m.content) ? m.content : [])].filter(b => b?.cache_control);
  for (const b of all.slice(0, Math.max(0, all.length - max))) delete b.cache_control;
  return Math.min(all.length, max);
}
// 💾 v228.15 캐시 표시가 하나도 없는 user 블록들은 예전처럼 글 하나로 (보내는 글은 같음)
export const flatUser = messages => messages.map(m => m.role === 'user' && Array.isArray(m.content) && m.content.every(b => b.type === 'text' && !b.cache_control) ? { ...m, content: m.content.map(b => b.text).join('') } : m);
// 💸 캐시로 아낀 값 (USD · 캐시를 안 썼을 때 대비): 읽기는 (1 − 읽기 배율) 아낌, 저장은 5분 0.25배 · 1시간 1배 더 냄
export function cacheSaveUSD(model, u = {}) {
  const [pi] = priceOf(model, u), cc = u.cache_creation;
  const w1h = cc?.ephemeral_1h_input_tokens || 0, w5m = cc ? (cc.ephemeral_5m_input_tokens || 0) : (u.cache_creation_input_tokens || 0);
  return ((u.cache_read_input_tokens || 0) * (1 - cacheReadX(model)) - w5m * 0.25 - w1h * 1) / 1e6 * pi;
}
// 🤝 같은 자료로 동시에 보내는 요청은 앞 요청이 답을 시작한 뒤에야 캐시를 읽을 수 있음 → 두 번째부터 이만큼 늦게 출발
export const SHARED_STAGGER_MS = 2500;

// ⚡ 빨리 답해야 할 때 생각 끄기: Sonnet 5.5 는 between_tools (effort high 이하), Haiku 5.5 는 disabled (high 이하)
//  🧠 v226.17 Sonnet 5.6 도 between_tools 를 보냄 (5.6 이 받는지는 아직 확인 안 됨 · 짧은 답(400~800 토큰)이 생각에 먹혀 잘리지 않게)
//   → 5.6 이 생각 설정을 400 으로 거절하면 아래 paramRejected 가 한 번 빼고 다시 보내고, 그 모델엔 이번 실행 동안 안 보냄 (회의는 안 멈춤)
//   Opus(5.5·5.6)·Fable 은 예전처럼 안 보냄
export const thinkOff = model => model === 'claude-sonnet-5-5' || model === 'claude-sonnet-5-6' ? { thinking: { type: 'between_tools' } } : model === 'claude-haiku-5-5' ? { thinking: { type: 'disabled' } } : {};
// 🧠 v226.17 5.6 모델을 이 키로 못 쓰면(없음·권한·404) 그 요청은 5.5 로 · 한 번만 알림 · 이번 실행 동안 5.5 로 (앱을 다시 열면 다시 시도)
export const DOWN56 = Object.freeze({ 'claude-opus-5-6': 'claude-opus-5-5', 'claude-sonnet-5-6': 'claude-sonnet-5-5' });
export const is56 = model => Object.hasOwn(DOWN56, model || '');
export const WARN56 = '⚠ 5.6 모델을 못 써서 5.5로 했어요';
const emsg = e => String(e?.message || e?.error?.error?.message || e || '');
export const modelUnavailable = e => !isCreditErr(e) && (e?.status === 404 || (e?.status === 403 && /model|permission|access/i.test(emsg(e))) || (e?.status === 400 && /model/i.test(emsg(e)) && /not.found|not.available|does not exist|unknown|invalid model|not supported|no access|permission/i.test(emsg(e)) && !/thinking|fallback|beta/i.test(emsg(e))));
// 400 요청 오류가 어떤 선택 칸 때문인지: 'thinking' · 'fallbacks'(서버 대체 모델 · beta) · null
//  🔧 v226.17 검사: 오류 글에 둘 다 나오면(예: "fallbacks are not supported when thinking is enabled") 후보 둘 다 → 실제로 보낸 칸 중 뺄 수 있는 것부터 뺌
export const paramsRejected = e => {
  if (e?.status !== 400 || isCreditErr(e)) return [];
  const m = emsg(e), out = [];
  if (/mid-conversation-output-config|per-turn effort|messages\.\d+\.output_config|role '?system'?|system (role|message)/i.test(m)) out.push('effortMsg'); // 🧠 v226.34 깊이만 바꾸는 system 메시지 (빼면 맨 위 effort 로 같은 깊이) · 🔧 v228.5 고침: "role 'system' is not supported on this model"(깊이 칸을 못 받는 모델 · 예: Opus 5.6)도 깊이 칸 탓 → 그 칸만 빼고 다시 (5.6 못 씀으로 보고 5.5 로 내리지 않음)
  if (/thinking/i.test(m)) out.push('thinking');
  if (/fallback|beta|anthropic-beta/i.test(m)) out.push('fallbacks');
  return out;
};
export const paramRejected = e => paramsRejected(e)[0] || null;
// 서버 대체 모델(fallbacks: 'default')을 붙이나: Haiku 는 없음 · 생각 끈 Sonnet(between_tools)은 대체 모델이 못 받을 수 있어 안 붙임
//  (noThink: 실제로 생각 끄기 칸을 보낼 때만 true · 그 칸을 뺀 모델이면 대체 모델 붙임)
export const fbOn = (model, noThink = false) => !String(model || '').startsWith('claude-haiku') && !(noThink && thinkOff(model).thinking?.type === 'between_tools');
// 혼잡(529 overloaded): SDK 재시도가 다 실패하면 5.6 → 5.5 로 그 요청만 한 번 더
export const isOverloaded = e => e?.status === 529 || /overloaded/i.test(emsg(e));
// 📶 연결 끊김(폰 통신 흔들림·잠깐 잠듦): SDK 재시도(짧게 2번)가 다 실패해도 10초·20초 쉬고 두 번 더 시도
//  응답을 받은 오류(400·401·429 등)는 다시 보내지 않음 — 429·5xx 는 SDK가 이미 재시도함
export const NET_WAITS = [10e3, 20e3];
// 💳 Anthropic API 충전금 부족 (400 "credit balance is too low")
export const isCreditErr = e => /credit balance is too low/i.test(e?.message || String(e || ''));
export const isNetErr = e => !e?.status && (e?.name === 'APIConnectionError' || e?.name === 'APIConnectionTimeoutError' || /connection|network|fetch|timed? ?out|load failed/i.test(e?.message || ''));
// ⏱ v226.15 한 번 요청에 기다리는 최대 시간 (SDK 기본 10분 → 최소 5분). 시간 초과는 다시 안 보냄 (멈춘 답이 회의를 1시간 넘게 붙잡지 않게)
//  긴 답(생각 포함 max_tokens)·웹 검색은 더 기다림: 토큰당 25ms + 검색 2분 · 최대 10분 (예전에 되던 느린 답을 끊지 않게)
export const LLM_TIMEOUT_MS = 300e3;
export const llmTimeout = (maxTokens = 16000, tools = false) => Math.min(600e3, Math.max(LLM_TIMEOUT_MS, (Number(maxTokens) || 0) * 25) + (tools ? 120e3 : 0));
export const isTimeoutErr = e => !e?.status && (e?.name === 'APIConnectionTimeoutError' || /timed? ?out/i.test(e?.message || ''));
// onDrop: 끊긴 요청을 다시 보내기 직전에 부름 (💸 끊긴 요청도 청구됐을 수 있어 비용을 추정해 셈)
export async function withNetRetry(fn, waits = NET_WAITS, onDrop = null) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= waits.length || !isNetErr(e) || isTimeoutErr(e)) throw e; try { onDrop?.(e); } catch { /* 셈 실패해도 다시 보냄 */ } await new Promise(r => setTimeout(r, waits[i])); }
  }
}
// 💸 v226.15 끊긴 요청 비용 추정: 보낸 글자 수 ÷ 3 을 입력 토큰으로 (출력은 모름 → 안 셈). 한도 쪽으로 조금 더 보수적
export const dropUSD = (model, body) => { try { return Math.round(JSON.stringify(body).length / 3) / 1e6 * priceOf(model)[0]; } catch { return 0; } };
export class LLM {
  constructor({ apiKey, model, collectModel, agentModels, onCost, seenStore, gapStore, onWarn }) {
    this.onWarn = onWarn || (() => {}); this.bad56 = new Set(); this.noParam = new Map(); // 🧠 v226.17 이번 실행 동안만 기억 (5.6 못 씀 · 모델별로 빼고 보낼 칸)
    this.model = model; this.collectModel = collectModel || ''; this.agentModels = agentModels || {};
    this.onCost = onCost || (() => {}); this.netWaits = NET_WAITS;
    this.client = apiKey ? new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 }) : null;
    // 고정 지시문(짧은 지문) → 마지막으로 보낸 시각. 💾 폰에 저장해서 앱이 다시 켜져도 캐시 표시를 이어감
    this.seenStore = seenStore || null;
    this.seen = new Map(Object.entries(this.seenStore?.load() || {}));
    // 💾 v225.5 승우 고정 지시문(지문)별 최근 부른 시각들 → 실제 간격으로 캐시 시간 고르기 (폰에 저장 · 하루 넘게 안 쓴 지문은 지움)
    this.gapStore = gapStore || null; this.gaps = null;
  }
  callGaps(fp, now, log = true) { // fp: 모델 + 지문 (캐시는 모델마다 따로) · log=false: 기록 없이 보기만 (📦 Batch)
    if (!this.gaps) { let g = {}; try { g = this.gapStore?.load() || {}; } catch { g = {}; } this.gaps = new Map(Object.entries(g).filter(([, v]) => Array.isArray(v))); }
    for (const [k, v] of this.gaps) if (!(now - (v.at(-1) || 0) < GAP_DAY)) this.gaps.delete(k);
    if (!log) { const t0 = this.gaps.get(fp) || []; return t0.slice(1).map((t, i) => (t - t0[i]) / 60e3); } // 보기만 (기록·저장 안 함)
    const ts = this.gaps.get(fp) || [];
    if (!(ts.at(-1) > now - GAP_DUP_MS)) ts.push(now); // 30초 안에 같은 앞부분 = 같은 회의 → 한 번으로
    const keep = ts.slice(-(ACE_TTL.keep + 1)); this.gaps.set(fp, keep);
    try { this.gapStore?.save(Object.fromEntries(this.gaps)); } catch { /* 저장 실패해도 요청은 그대로 */ }
    return keep.slice(1).map((t, i) => (t - keep[i]) / 60e3);
  }
  // 💾 v228.15 모든 직원 캐시 시간: 실제 간격으로 고르고, 간격 기록이 모자라면 55분 안에 본 앞부분이면 1시간 (승우와 같은 규칙)
  ttlFor(key, now, hot, readX = 0.1, log = true) {
    const pick = key ? chooseTtl(this.callGaps(key, now, log), readX) : { ttl: 'none' };
    return { ttl: pick.ttl || (hot ? '1h' : 'none'), pick };
  }
  // 💾 v228.15 '최근 본 앞부분'은 모델마다 따로 (캐시는 모델마다 따로 · 그림자·대신 모델에 1시간 저장(2배)만 내지 않게)
  //  model 없이 부르면(예전 시험·Batch) 예전처럼 지문만
  seenHot(fp, now, model = '') {
    for (const [k, t] of this.seen) if (now - t > CACHE_WINDOW) this.seen.delete(k);
    if (!fp) return false;
    const k = (model ? model + ':' : '') + fp, hot = this.seen.has(k);
    this.seen.set(k, now); this.seenStore?.save(Object.fromEntries(this.seen));
    return hot;
  }
  // 💾 v225.5 승우 요청: 내용·순서 의미는 그대로, 글자 그대로 같은 앞부분을 길게
  //  system = [고정 지시문 ◆]
  //  user   = [지금 상황: 아주 드문 줄(수칙·공유 기억) ◆] + [가끔 줄(과외·교훈·성적) ◆] + [숫자 토론 설명(켜진 회의만) + 매번 바뀌는 줄 + 회의 자료]   (◆ = 캐시 표시)
  //  🔧 검사: 숫자 토론 설명이 캐시 표시 앞에 있으면 켜고 끌 때 뒤 묶음 캐시가 다 깨짐 → 표시 뒤로
  //  이어 붙인 글은 예전 [지금 상황] 글과 같은 내용 (가끔 줄은 드문 것부터 앞에 · 매번 바뀌는 줄보다 앞에 있던 것만 옮김)
  //  💾 v228.15 승우만이 아니라 회의 자료를 나눠 쓰지 않는 모든 직원이 이 모양 (민재·영민·기찬·도현·매도 회의·복기 등)
  buildAce(system, user, now = Date.now(), readX = 0.1, model = '', noLog = false) {
    const { stat, items, lates } = splitParts(system);
    const fp = stat ? fingerprint(stat) : '';
    const hot = this.seenHot(fp, now, model);
    const { ttl, pick } = this.ttlFor(fp ? (model ? model + ':' : '') + fp : '', now, hot, readX, !noLog); // 간격 기록이 모자라면 예전 규칙 (55분 안에 본 지시문이면 1시간)
    const cc = ccOf(ttl);
    const sys = stat ? [{ type: 'text', text: stat, ...cc }] : [];
    let lead = 0; while (lead < items.length && items[lead].kind === 'S') lead++;
    const semi = items.slice(0, lead).map((x, i) => ({ ...x, i })).sort((a, b) => a.r - b.r || a.i - b.i);
    const marked = [semi.filter(x => x.r <= 1), semi.filter(x => x.r > 1)].filter(a => a.length);
    const blocks = marked.map((a, k) => ({ type: 'text', text: (k ? '\n' : '[지금 상황]\n') + a.map(x => x.t).join('\n'), ...cc }));
    const L = lates.join('').trim(), D = items.slice(lead).map(x => x.t);
    // 매번 바뀌는 묶음: [숫자 토론 설명] → [매번 바뀌는 줄] → 회의 자료 (지시가 자료보다 앞인 것은 예전과 같음)
    const parts = [...(L ? [L] : []), ...(D.length ? [(blocks.length ? '' : '[지금 상황]\n') + D.join('\n')] : [])];
    const tail = parts.length ? (blocks.length ? (L ? '\n\n' : '\n') : '') + parts.join('\n\n') + `\n\n${user}` : (blocks.length ? `\n\n${user}` : user);
    const content = blocks.length || parts.length ? [...blocks, { type: 'text', text: tail }] : user;
    return { system: sys.length ? sys : undefined, messages: [{ role: 'user', content }], hot, ttl, pick };
  }
  // 고정 지시문과 사용자 메시지를 만들고, 1시간 안에 같은 지시문을 보냈으면 캐시 표시
  // 🤝 shared: 여러 직원이 똑같이 받는 회의 자료. 지시문 맨 앞에 두고 5분 캐시 → 같은 회의의 두 번째 직원부터 자료값 5%
  //  (자료가 앞에 오면 그 뒤 지시문의 1시간 캐시는 못 씀: 자료가 지시문보다 훨씬 커서 이쪽이 이득)
  // 💾 v225.4 lead: 회의 자료(shared)를 나눠 쓰는 직원들이 글자 하나까지 똑같이 받는 고정 지시문 (강혁·동헌 공통 규칙).
  //  자료보다 앞에 두고 1시간 캐시 → 자료를 처음 올리는 쪽(강혁)도 지난 회의의 고정 지시문을 캐시로 읽음
  //  (예전엔 자료가 맨 앞이라 강혁은 늘 저장만 하고 읽은 적이 거의 없었음 · 동헌은 강혁이 올린 자료+규칙을 그대로 읽음)
  // 💾 v226.27 fix: 회의 자료(shared) 맨 앞의 고정 설명(숫자표 읽는 법 · 회의마다 글자 하나 안 바뀜). 공통 규칙 바로 뒤 따로 블록 · 1시간 표시를 이 블록 끝으로
  //  → 강혁도 [공통 규칙 + 고정 설명]까지(≈1,000 토큰)를 캐시로 읽고, 매 회의 새로 저장하는 건 바뀌는 자료만 (이어 붙인 글은 예전과 같음 · 블록만 나눔)
  //  💾 v228.15 opt.model 이 오면(ask) 공통 규칙 캐시 시간도 실제 간격으로 (5분·1시간·없음) · 최근 본 앞부분은 모델마다 따로
  //   공통 규칙(+고정 설명)은 같은 회의의 같은 모델 직원(강혁·동헌 · 리스크 팀)이 글자 하나까지 같게 받음 → 첫 직원이 저장, 다음 직원이 읽음
  build(system, user, now = Date.now(), shared = '', lead = '', fix = '', opt = {}) {
    // fix 는 회의 자료(shared)의 맨 앞 글: 자료가 fix 로 시작할 때만 떼어 냄 (아니면 예전 그대로 한 블록 · 글은 늘 shared 전체)
    if (fix && !(typeof shared === 'string' && shared.startsWith(fix) && shared.length > fix.length)) fix = '';
    if (lead && !shared) { system = system ? lead + '\n' + system : lead; lead = ''; } // 🩹 자료 없이 lead 만 오면 지시문에 합침 (빠뜨리지 않음)
    const { stat, moved } = splitSystem(system);
    const L = shared && lead ? splitSystem(lead) : { stat: '', moved: [] };
    const fp = stat && !shared ? fingerprint(stat) : L.stat || fix ? fingerprint(fix ? L.stat + '\u0000' + fix : L.stat) : ''; // 고정 설명이 있으면 [규칙 + 설명] 전체가 같아야 hot
    const model = opt.model || '';
    const hot = this.seenHot(fp, now, model);
    const ttl = model && fp ? this.ttlFor(model + ':' + fp, now, hot, opt.readX ?? cacheReadX(model), !opt.noLog).ttl : hot ? '1h' : 'none';
    const h1 = ccOf(ttl); // 공통 규칙 쪽 표시 (1시간 또는 5분) · 뒤 회의 자료는 늘 5분 → 1시간이 5분보다 앞 (API 규칙)
    const top = L.stat ? [{ type: 'text', text: L.stat, ...(fix ? {} : h1) }] : []; // 1시간 캐시는 5분 캐시보다 앞에 와야 함
    const fixed = fix ? [{ type: 'text', text: `[회의 자료]\n${fix}`, ...h1 }] : [];
    const head = shared ? [...fixed, { type: 'text', text: fix ? shared.slice(fix.length) : `[회의 자료]\n${shared}`, cache_control: { type: 'ephemeral' } }] : [];
    const body = stat ? [{ type: 'text', text: stat, ...(shared ? {} : h1) }] : [];
    const sys = top.length || head.length || body.length ? [...top, ...head, ...body] : undefined;
    moved.push(...L.moved); // 바뀌는 부분 순서는 예전 지시문 순서 그대로 (직원 머리말 → 공통 규칙)
    const content = moved.length ? `[지금 상황]\n${moved.join('\n')}\n\n${user}` : user;
    return { system: sys, messages: [{ role: 'user', content }], hot };
  }
  modelFor(who, tier, force) {
    const m = (PRICES[force] ? force : '') || (PRICES[this.agentModels[who]] ? this.agentModels[who] : '') || (tier === 'collect' && this.collectModel) || this.model;
    const m2 = isFable(m) && this.fableBad ? FABLE_BACKUP : m;
    return this.bad56?.has(m2) ? DOWN56[m2] : m2;
  }
  dropped(model) { return this.noParam?.get(model) || new Set(); }
  dropParam(model, p) { const s = new Set(this.dropped(model)); s.add(p); this.noParam.set(model, s); }
  // 5.6 을 못 씀 → 이번 실행 동안 5.5 · 알림은 모델마다 한 번 (오류 기록 + 채팅)
  down56(model, e) {
    if (this.bad56.has(model)) return;
    this.bad56.add(model);
    try { this.onWarn(WARN56, `${model} → ${DOWN56[model]}: ${emsg(e).slice(0, 120)}`); } catch { /* 알림 실패해도 요청은 그대로 */ }
  }
  // schema 가 있으면 JSON 으로 받습니다. tools 가 있으면(웹 검색) 텍스트로 받습니다.
  // bill: 🧾 v228.20 비용·캐시 장부 키만 따로 (예: 다인 교훈 INSP_REFL · 승우 복기 ACE_REV · 모델은 who 설정 그대로)
  // who: 직원 이름. ⚙에서 직원별로 고른 모델이 있으면 그걸 씁니다 (자료 수집 직원만)
  async ask({ system, user, schema, effort = 'medium', tools, maxTokens = 16000, tier, who, model: force, noThink = false, think = '', timeoutMs = 0, shared = '', lead = '', fix = '', side = false, aceCache = false, tierEffort = null, bill = '' }) { // 🧠 v229 think 'adaptive': 깊게 생각 (리스크 팀 Haiku) · timeoutMs: 이 요청만 시간 초과 // 🔧 v199 side: 복기·잡담·보고·교훈 (하루 예산의 곁 일 몫으로 셈)
    if (srvView()) throw new Error('srv-view'); // ☁️ v228 서버 모드: 이 폰은 AI 를 안 부름 (돈이 두 번 나가지 않게)
    let model = this.modelFor(who, tier, force);
    if (!this.client) throw new Error('Claude API 키가 없습니다');
    const tE = TIER_EFFORTS.includes(tierEffort) ? tierEffort : null; // 🧠 v226.34 점수별 깊이: 그대로 보냄 (Fable 한 단계 낮추기 안 함 · Opus 로 대신해도 같은 깊이)
    const effort0 = tE || effort;
    if (tE) effort = tE; else if (isFable(model)) effort = FABLE_STEP[effort] || effort;
    // 💾 v228.15 회의 자료를 나눠 쓰지 않는 모든 직원: 승우 모양(고정 지시문 ◆ · 드문 줄 ◆ · 가끔 줄 ◆ · 매번 바뀌는 것) + 실제 간격 캐시 시간
    //  회의 자료를 나눠 쓰는 직원(강혁·동헌·리스크 팀): [공통 규칙(+고정 설명) ◆ 간격 캐시 시간] → [회의 자료 ◆ 5분] → 직원 머리말·역할
    //  aceCache 는 예전 호환용 (이제 모두 같은 길)
    const now0 = Date.now(), rx = cacheReadX(model);
    const built = !shared ? this.buildAce(lead ? (system ? lead + '\n' + system : lead) : system, user, now0, rx, model) : this.build(system, user, now0, shared, lead, fix, { model, readX: rx });
    const messages = aceCache ? built.messages : flatUser(built.messages); system = built.system; // 표시 없는 user 블록은 예전처럼 글 하나
    const marked = capMarks(system, messages); // 💾 v225.5 승우 결재: 앞부분 고정 + 실제 간격으로 캐시 시간 · v225.4 lead 는 회의 자료와 함께 (승우 결재엔 lead 없음 · 혹시 오면 지시문 앞에 합침)
    let output_config = { effort };
    if (schema) output_config.format = { type: 'json_schema', schema };
    let res, usd = 0, outUSD = 0, swapped = false; const tok = side ? { side: 1 } : {}; const sources = []; const searchErrors = [];
    try { // 🔧 v178: 이어 받기(웹 검색 pause_turn) 중 뒤 요청이 실패해도 앞에서 이미 쓴 돈은 비용·하루 한도에 셈
    for (let i = 0; i < 5; i++) {
      const drop = () => { const x = dropUSD(model, { system, messages }); usd += x; tok.netDrop = (tok.netDrop || 0) + 1; tok.dropUSD = +((tok.dropUSD || 0) + x).toFixed(6); };
      let effTry = false, effTryM = null; // 🔧 v226.34 고침 1: 이유를 모르는 400 → 이 요청만 깊이 칸 없이 한 번 (그게 되면 그때만 이번 실행 동안 뺌)
      let sent = {}; // 🔧 v226.17 검사: 이번에 실제로 보낸 선택 칸 (400 이 어느 칸 때문인지 고를 때)
      const req = () => { const d = this.dropped(model), th = d.has('thinking') ? {} : noThink ? thinkOff(model) : think === 'adaptive' ? { thinking: { type: 'adaptive' } } : {};
        sent = { thinking: !!th.thinking, fallbacks: fbOn(model, noThink && !!th.thinking) && !d.has('fallbacks'), effortMsg: !!tE && !d.has('effortMsg') && !effTry };
        const oc = tE ? { ...output_config, effort: sent.effortMsg ? EFFORT_PIN : tE } : output_config; // 🧠 v226.34 맨 위 effort 고정 (캐시 앞부분 그대로)
        const msgs = sent.effortMsg ? [...messages, { role: 'system', content: [], output_config: { effort: tE } }] : messages; // 깊이는 맨 끝 한 칸 (이 답에만)
        const betas = [...(sent.fallbacks ? ['server-side-fallback-2026-07-01'] : []), ...(sent.effortMsg ? [EFFORT_BETA] : [])];
        return this.client.beta.messages.create({
        model, max_tokens: maxTokens, system, messages: msgs, output_config: oc,
        ...(tools ? { tools: dropBlocked(tools) } : {}),
        ...th,
        // 생각을 끈 요청(between_tools)은 대체 모델이 못 받을 수 있어 대체 모델 없이 보냄 (실패하면 코드 규칙으로)
        ...(betas.length ? { betas } : {}), ...(sent.fallbacks ? { fallbacks: 'default' } : {}),
      }, { timeout: timeoutMs > 0 ? timeoutMs : this.timeoutMs ?? llmTimeout(maxTokens, !!tools), ...(timeoutMs > 0 ? { maxRetries: 0 } : {}) }); }; // 🐞 v228.16 이 요청만 시간 초과(회의가 기다리지 않음): SDK 가 뒤에서 다시 보내지 않게 (버린 답에 돈 안 씀 · 실패하면 코드 판정) // ⏱ v226.15 시간 초과 (긴 답·웹 검색은 더 기다림)
      // 🧠 v226.17 실패하면 고칠 수 있는 것만 고쳐 다시 (최대 4번): 거절된 선택 칸 빼기 · 5.6 못 씀 → 5.5 · Fable 못 씀 → Opus · 혼잡 → 5.5 · 막힌 사이트 빼기
      for (let k = 0; ; k++) {
        try { res = await withNetRetry(req, this.netWaits, drop); break; }
        catch (e) {
          if (isNetErr(e)) { try { drop(); } catch { /* 셈 실패는 원래 오류를 가리지 않음 */ } } // 💸 v226.15 마지막 끊김·시간 초과도 청구됐을 수 있어 추정 비용에 셈
          if (!(e?.status >= 400 && e?.status < 500) || [401, 403, 429].includes(e?.status)) linkSeen('claude', false, { status: e?.status || 0, err: e?.status ? `HTTP ${e.status}` : '연결 못 함' }); // 🔌 (400 요청 문제·충전금은 불빛 대신 따로 보임)
          if (k >= 4) throw e;
          let p = paramsRejected(e).find(x => sent[x]); // 실제로 보낸 칸 중 첫째 (thinking 을 못 빼면 fallbacks)
          // 🧠 v226.34 깊이 칸을 보냈는데 이유를 모르는 400 → 깊이 칸부터 빼고 한 번 더 (맨 위 effort 로 같은 깊이 · 회의가 400 으로 멈추지 않게)
          //  🔧 v226.34 고침 1: 이유를 모르는 400 은 이 요청만 빼 봄 (바로 이번 실행 동안 빼면 상관없는 400 하나로 깊이가 맨 위 effort 로 가서 깊이가 바뀔 때마다 캐시가 깨짐)
          if (!p && sent.effortMsg && e?.status === 400 && !isCreditErr(e) && !(isFable(model) && fableUnavailable(e)) && !(is56(model) && modelUnavailable(e)) && !blockedFrom(e.message).length) { effTry = true; effTryM = model; continue; }
          if (p) { this.dropParam(model, p); if (p === 'thinking' && think && !noThink) { try { this.onWarn('⚠ 깊게 생각(adaptive)을 이 모델이 안 받아 빼고 보냈어요', `${model}: ${emsg(e).slice(0, 120)}`); } catch { /* 알림만 */ } } continue; } // 이 모델엔 이번 실행 동안 그 칸을 안 보냄 · 🧠 v229 깊게 생각이 빠지면 한 번 알림
          if (is56(model) && modelUnavailable(e)) { this.down56(model, e); model = DOWN56[model]; continue; }
          if (isFable(model) && fableUnavailable(e) && !blockedFrom(e.message).length) { // 🧠 Fable 을 못 씀 → 이번 실행 동안 Opus 로 (같은 요청 한 번 더)
            this.fableBad = String(e.message || e).slice(0, 120); model = this.modelFor('', '', FABLE_BACKUP); output_config = { ...output_config, effort: effort0 };
            continue;
          }
          if (is56(model) && !swapped && isOverloaded(e)) { swapped = true; model = DOWN56[model]; continue; } // 이 요청만
          const bad = e?.status === 400 ? blockedFrom(e.message).filter(d => !BLOCKED_DOMAINS.has(d)) : [];
          if (!bad.length) throw e;
          bad.forEach(d => BLOCKED_DOMAINS.add(d)); // 막힌 사이트는 빼고 한 번 더
        }
      }
      linkOk('claude');
      if (effTry && effTryM === model) { this.dropParam(model, 'effortMsg'); effTry = false; } // 깊이 칸 없이 됐음 → 그 칸이 원인 → 이번 실행 동안 뺌
      usd += costUSD(PRICES[res.model] ? res.model : model, res.usage); // 날짜 붙은 모델 이름 등 표에 없으면 요청한 모델 값으로 (outUSD 와 같게)
      outUSD += (res.usage?.output_tokens || 0) / 1e6 * priceOf(PRICES[res.model] ? res.model : model, res.usage)[1];
      tok.maxPrompt = Math.max(tok.maxPrompt || 0, promptTokens(res.usage)); // 📏 한 번에 보낸 가장 긴 입력 (💸 카드 · 10만 넘으면 Haiku 값 5배)
      for (const k of ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens']) tok[k] = (tok[k] || 0) + (res.usage?.[k] || 0);
      try { // 💾 v228.15 캐시 기록 (💸 카드: 직원별 아낀 값 · 표시했는데 저장·읽기가 0 = 앞부분이 모델 최소 길이보다 짧음)
        const cm = res.usage?.cache_creation;
        if (cm) { tok.cache_creation_1h = (tok.cache_creation_1h || 0) + (cm.ephemeral_1h_input_tokens || 0); tok.cache_creation_5m = (tok.cache_creation_5m || 0) + (cm.ephemeral_5m_input_tokens || 0); }
        tok.svUSD = (tok.svUSD || 0) + cacheSaveUSD(PRICES[res.model] ? res.model : model, res.usage || {});
        tok.marked = marked;
      } catch { /* 기록만 */ }
      for (const b of res.content || []) if (b.type === 'web_search_tool_result') {
        if (Array.isArray(b.content)) { for (const x of b.content) if (x.url) sources.push({ url: x.url, title: x.title || '', age: x.page_age || '' }); }
        else if (b.content?.error_code) searchErrors.push(b.content.error_code); // 검색 실패 이유 (횟수 초과, 요청 몰림 등)
      }
      // 🧠 v226.17 5.6 이 거절(refusal · 서버 대체 모델도 못 받았을 때)하면 그 요청만 5.5 로 한 번 더 (앞 요청 값은 이미 셈)
      if (res.stop_reason === 'refusal' && is56(model) && !swapped) { swapped = true; model = DOWN56[model]; continue; }
      if (res.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: res.content }); // 웹 검색이 길어지면 이어서
    }
    } catch (e) {
      if (usd > 0) { try { tok.outUSD = outUSD; this.onCost(usd, tok, bill || who || '기타'); } catch { /* 비용 기록 실패는 원래 오류를 가리지 않음 */ } }
      if (usd > 0 && e && typeof e === 'object') try { e.usd = usd; } catch { /* 읽기 전용 오류 */ } // 부른 쪽(🗣 대화 한도)이 쓴 돈을 셈
      throw e;
    }
    tok.outUSD = outUSD; // 출력(생각 포함) 값: 어디서 돈이 나가는지 보기용
    this.onCost(usd, tok, bill || who || '기타');
    this.lastUsage = tok;
    const paid = e => Object.assign(e, { usd }); // 🔧 v178: 돈은 이미 씀 (부른 쪽 한도 셈용)
    if (res.stop_reason === 'refusal') throw paid(new Error('AI가 이 요청을 거절했습니다'));
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    const used = model; // 🧠 v226.17 실제로 부른 모델 (5.5 로 내려갔으면 5.5 · 승우 기록의 model 칸)
    if (!schema) { if (!tools && who) ngTrack(who, null, text); return { text, usd, sources, searchErrors, model: used, ...(res.stop_reason === 'max_tokens' ? { stop: 'max_tokens' } : {}) }; } // ⏱ v228.85 글 답이 잘렸으면 표시 (Haiku 응답 시간 잘림 셈 · 글은 그대로 씀)
    let json; try { json = JSON.parse(text); } catch { json = undefined; }
    if (json !== undefined) { if (who) ngTrack(who, json); return { json, text, usd, model: used }; }
    try { return { json: JSON.parse(text), text, usd, model: used }; }
    catch { throw paid(new Error('AI 응답을 읽지 못했습니다' + (res.stop_reason === 'max_tokens' ? ' (응답이 잘림)' : ''))); }
  }
}

// 📦 Batch API (반값, 늦게 받음): 급하지 않은 일(거래 뒤 교훈 쓰기)용. 실패하면 부른 쪽이 바로 호출로 바꿈
export async function batchSubmit(llm, reqs) {
  if (srvView()) throw new Error('srv-view'); // ☁️ v228
  if (!llm.client) throw new Error('Claude API 키가 없습니다');
  const requests = reqs.map(({ id, system, user, schema, effort = 'low', maxTokens = 3000, model }) => {
    const b = llm.build(system, user, Date.now(), '', '', '', { noLog: true }); // 💾 v228.15 늦게 받는 요청은 간격 기록에 안 넣음
    const m = llm.modelFor ? llm.modelFor('', '', model || llm.model) : model || llm.model; // 🔧 v226.17 검사: 5.6 못 쓰는 게 알려졌으면 5.5 로
    return { custom_id: id, params: { model: m, max_tokens: maxTokens, ...(b.system ? { system: b.system } : {}), messages: b.messages, output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) } } };
  });
  const r = await llm.client.messages.batches.create({ requests });
  return r.id;
}
// 끝났으면 [{ id, json, usd }] (실패한 건 json 이 null), 아직이면 null
export async function batchFetch(llm, batchId) {
  const b = await llm.client.messages.batches.retrieve(batchId);
  if (b.processing_status !== 'ended') return null;
  const out = [];
  for await (const r of await llm.client.messages.batches.results(batchId)) {
    const m = r.result?.type === 'succeeded' ? r.result.message : null, err = !m ? String(r.result?.error?.error?.type || r.result?.error?.type || r.result?.type || 'errored') : '';
    let json = null, usd = 0;
    if (m) {
      usd = costUSD(m.model, m.usage, true);
      try { json = JSON.parse(m.content.filter(c => c.type === 'text').map(c => c.text).join('')); } catch { json = null; }
    }
    out.push({ id: r.custom_id, json, usd, usage: m?.usage || null, ...(err ? { err } : {}) }); // err: 실패(모델 못 씀 등) → 부른 쪽이 바로 호출로
  }
  return out;
}

// 텍스트 끝의 ```json 블록을 꺼냄 (웹 검색 응답용)
export function tailJSON(text) {
  const m = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop();
  const raw = m ? m[1] : (text.match(/\{[\s\S]*\}\s*$/) || [])[0];
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
