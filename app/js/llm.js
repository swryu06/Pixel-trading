// Claude 호출 (공식 SDK를 폰 브라우저에서 직접 사용). 키는 폰에만 있습니다.
import { Anthropic } from '../vendor/anthropic.mjs';
import { linkOk, linkSeen } from './links.js'; // 🔌 v170 불빛 기록만 (키는 안 남김)
import { ngTrack } from './numground.js'; // 📏 v206 직원별 수치 근거 비율 (기록만)

// $/백만 토큰 (입력, 출력). 웹 검색은 1,000회당 약 $10 (추정).
export const PRICES = {
  'claude-fable-5-2': [8, 40], // 🧠 승우(최종 결정) 업그레이드용: 가장 똑똑함, Opus 의 2배 값. 생각은 늘 켜짐(끌 수 없음)
  'claude-opus-5-5': [4, 20],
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

// 💾 캐시 값: 읽기는 Opus·Sonnet 5.5가 입력값의 5%, 그 밖 10%. 저장은 5분짜리 1.25배, 1시간짜리 2배. 📦 Batch(늦게 받기)는 전부 반값
export const cacheReadX = model => /^claude-fable-5-2/.test(model) ? 0.025 : /^claude-(opus|sonnet)-5-5/.test(model) ? 0.05 : 0.1; // Fable 캐시 읽기 $0.20 (입력 $8 의 2.5%)
// 🧠 Fable 은 같은 effort 에서 더 오래 생각함 → 스캘핑 결재가 늦지 않게 한 단계 낮춰 보냄 (Opus high ≈ Fable medium)
export const FABLE_STEP = { max: 'high', xhigh: 'high', high: 'medium' };
export const isFable = model => /^claude-fable/.test(model || '');
// 🧠 Fable 을 이 API 키로 못 쓰는 경우(데이터 보관 조건·권한 등 400): 이번 실행 동안 Opus 로 대신
export const FABLE_BACKUP = 'claude-opus-5-5';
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
export function splitSystem(system) {
  const moved = [];
  const stat = String(system || '').replace(/\u2063D\u2063([\s\S]*?)\u2063E\u2063/g, (_, t) => { moved.push(t); return ''; }).replace(/\n{2,}/g, '\n');
  return { stat, moved };
}
export const CACHE_WINDOW = 55 * 60e3;
// 지시문 지문 (FNV-1a 두 개 + 길이): 긴 지시문 전체를 폰에 저장하지 않으려고
export function fingerprint(t) {
  let a = 0x811c9dc5, b = 0x01000193 ^ t.length;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length.toString(36);
}
// 🤝 같은 자료로 동시에 보내는 요청은 앞 요청이 답을 시작한 뒤에야 캐시를 읽을 수 있음 → 두 번째부터 이만큼 늦게 출발
export const SHARED_STAGGER_MS = 2500;

// ⚡ 빨리 답해야 할 때 생각 끄기: Sonnet 5.5 는 between_tools (effort high 이하), Haiku 5.5 는 disabled (high 이하)
export const thinkOff = model => model === 'claude-sonnet-5-5' ? { thinking: { type: 'between_tools' } } : model === 'claude-haiku-5-5' ? { thinking: { type: 'disabled' } } : {};
// 📶 연결 끊김(폰 통신 흔들림·잠깐 잠듦): SDK 재시도(짧게 2번)가 다 실패해도 10초·20초 쉬고 두 번 더 시도
//  응답을 받은 오류(400·401·429 등)는 다시 보내지 않음 — 429·5xx 는 SDK가 이미 재시도함
export const NET_WAITS = [10e3, 20e3];
// 💳 Anthropic API 충전금 부족 (400 "credit balance is too low")
export const isCreditErr = e => /credit balance is too low/i.test(e?.message || String(e || ''));
export const isNetErr = e => !e?.status && (e?.name === 'APIConnectionError' || e?.name === 'APIConnectionTimeoutError' || /connection|network|fetch|timed? ?out|load failed/i.test(e?.message || ''));
export async function withNetRetry(fn, waits = NET_WAITS) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= waits.length || !isNetErr(e)) throw e; await new Promise(r => setTimeout(r, waits[i])); }
  }
}
export class LLM {
  constructor({ apiKey, model, collectModel, agentModels, onCost, seenStore }) {
    this.model = model; this.collectModel = collectModel || ''; this.agentModels = agentModels || {};
    this.onCost = onCost || (() => {}); this.netWaits = NET_WAITS;
    this.client = apiKey ? new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 }) : null;
    // 고정 지시문(짧은 지문) → 마지막으로 보낸 시각. 💾 폰에 저장해서 앱이 다시 켜져도 캐시 표시를 이어감
    this.seenStore = seenStore || null;
    this.seen = new Map(Object.entries(this.seenStore?.load() || {}));
  }
  // 고정 지시문과 사용자 메시지를 만들고, 1시간 안에 같은 지시문을 보냈으면 캐시 표시
  // 🤝 shared: 여러 직원이 똑같이 받는 회의 자료. 지시문 맨 앞에 두고 5분 캐시 → 같은 회의의 두 번째 직원부터 자료값 5%
  //  (자료가 앞에 오면 그 뒤 지시문의 1시간 캐시는 못 씀: 자료가 지시문보다 훨씬 커서 이쪽이 이득)
  // 💾 v225.4 lead: 회의 자료(shared)를 나눠 쓰는 직원들이 글자 하나까지 똑같이 받는 고정 지시문 (강혁·동헌 공통 규칙).
  //  자료보다 앞에 두고 1시간 캐시 → 자료를 처음 올리는 쪽(강혁)도 지난 회의의 고정 지시문을 캐시로 읽음
  //  (예전엔 자료가 맨 앞이라 강혁은 늘 저장만 하고 읽은 적이 거의 없었음 · 동헌은 강혁이 올린 자료+규칙을 그대로 읽음)
  build(system, user, now = Date.now(), shared = '', lead = '') {
    if (lead && !shared) { system = system ? lead + '\n' + system : lead; lead = ''; } // 🩹 자료 없이 lead 만 오면 지시문에 합침 (빠뜨리지 않음)
    const { stat, moved } = splitSystem(system);
    const L = shared && lead ? splitSystem(lead) : { stat: '', moved: [] };
    for (const [k, t] of this.seen) if (now - t > CACHE_WINDOW) this.seen.delete(k);
    const fp = stat && !shared ? fingerprint(stat) : L.stat ? fingerprint(L.stat) : '';
    const hot = !!fp && this.seen.has(fp);
    if (fp) { this.seen.set(fp, now); this.seenStore?.save(Object.fromEntries(this.seen)); }
    const h1 = hot ? { cache_control: { type: 'ephemeral', ttl: '1h' } } : {};
    const top = L.stat ? [{ type: 'text', text: L.stat, ...h1 }] : []; // 1시간 캐시는 5분 캐시보다 앞에 와야 함
    const head = shared ? [{ type: 'text', text: `[회의 자료]\n${shared}`, cache_control: { type: 'ephemeral' } }] : [];
    const body = stat ? [{ type: 'text', text: stat, ...(shared ? {} : h1) }] : [];
    const sys = top.length || head.length || body.length ? [...top, ...head, ...body] : undefined;
    moved.push(...L.moved); // 바뀌는 부분 순서는 예전 지시문 순서 그대로 (직원 머리말 → 공통 규칙)
    const content = moved.length ? `[지금 상황]\n${moved.join('\n')}\n\n${user}` : user;
    return { system: sys, messages: [{ role: 'user', content }], hot };
  }
  modelFor(who, tier, force) {
    const m = (PRICES[force] ? force : '') || (PRICES[this.agentModels[who]] ? this.agentModels[who] : '') || (tier === 'collect' && this.collectModel) || this.model;
    return isFable(m) && this.fableBad ? FABLE_BACKUP : m;
  }
  // schema 가 있으면 JSON 으로 받습니다. tools 가 있으면(웹 검색) 텍스트로 받습니다.
  // who: 직원 이름. ⚙에서 직원별로 고른 모델이 있으면 그걸 씁니다 (자료 수집 직원만)
  async ask({ system, user, schema, effort = 'medium', tools, maxTokens = 16000, tier, who, model: force, noThink = false, shared = '', lead = '', side = false }) { // 🔧 v199 side: 복기·잡담·보고·교훈 (하루 예산의 곁 일 몫으로 셈)
    let model = this.modelFor(who, tier, force);
    if (!this.client) throw new Error('Claude API 키가 없습니다');
    const effort0 = effort;
    if (isFable(model)) effort = FABLE_STEP[effort] || effort;
    const built = this.build(system, user, Date.now(), shared, lead), messages = built.messages; system = built.system;
    let output_config = { effort };
    if (schema) output_config.format = { type: 'json_schema', schema };
    let res, usd = 0, outUSD = 0; const tok = side ? { side: 1 } : {}; const sources = []; const searchErrors = [];
    try { // 🔧 v178: 이어 받기(웹 검색 pause_turn) 중 뒤 요청이 실패해도 앞에서 이미 쓴 돈은 비용·하루 한도에 셈
    for (let i = 0; i < 5; i++) {
      const req = () => this.client.beta.messages.create({
        model, max_tokens: maxTokens, system, messages, output_config,
        ...(tools ? { tools: dropBlocked(tools) } : {}),
        ...(noThink ? thinkOff(model) : {}),
        // 생각을 끈 요청(between_tools)은 대체 모델이 못 받을 수 있어 대체 모델 없이 보냄 (실패하면 코드 규칙으로)
        ...(model.startsWith('claude-haiku') || (noThink && model === 'claude-sonnet-5-5') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      });
      try { res = await withNetRetry(req, this.netWaits); }
      catch (e) {
        if (!(e?.status >= 400 && e?.status < 500) || [401, 403, 429].includes(e?.status)) linkSeen('claude', false, { status: e?.status || 0, err: e?.status ? `HTTP ${e.status}` : '연결 못 함' }); // 🔌 (400 요청 문제·충전금은 불빛 대신 따로 보임)
        if (isFable(model) && fableUnavailable(e) && !blockedFrom(e.message).length) { // 🧠 Fable 을 못 씀 → 이번 실행 동안 Opus 로 (같은 요청 한 번 더)
          this.fableBad = String(e.message || e).slice(0, 120); model = FABLE_BACKUP; output_config = { ...output_config, effort: effort0 };
          res = await withNetRetry(req, this.netWaits);
        } else {
        const bad = e?.status === 400 ? blockedFrom(e.message) : [];
        if (!bad.length) throw e;
        bad.forEach(d => BLOCKED_DOMAINS.add(d)); // 막힌 사이트는 빼고 한 번 더
        res = await withNetRetry(req, this.netWaits);
        }
      }
      linkOk('claude');
      usd += costUSD(PRICES[res.model] ? res.model : model, res.usage); // 날짜 붙은 모델 이름 등 표에 없으면 요청한 모델 값으로 (outUSD 와 같게)
      outUSD += (res.usage?.output_tokens || 0) / 1e6 * priceOf(PRICES[res.model] ? res.model : model, res.usage)[1];
      tok.maxPrompt = Math.max(tok.maxPrompt || 0, promptTokens(res.usage)); // 📏 한 번에 보낸 가장 긴 입력 (💸 카드 · 10만 넘으면 Haiku 값 5배)
      for (const k of ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens']) tok[k] = (tok[k] || 0) + (res.usage?.[k] || 0);
      for (const b of res.content || []) if (b.type === 'web_search_tool_result') {
        if (Array.isArray(b.content)) { for (const x of b.content) if (x.url) sources.push({ url: x.url, title: x.title || '', age: x.page_age || '' }); }
        else if (b.content?.error_code) searchErrors.push(b.content.error_code); // 검색 실패 이유 (횟수 초과, 요청 몰림 등)
      }
      if (res.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: res.content }); // 웹 검색이 길어지면 이어서
    }
    } catch (e) {
      if (usd > 0) { try { tok.outUSD = outUSD; this.onCost(usd, tok, who || '기타'); } catch { /* 비용 기록 실패는 원래 오류를 가리지 않음 */ } }
      if (usd > 0 && e && typeof e === 'object') try { e.usd = usd; } catch { /* 읽기 전용 오류 */ } // 부른 쪽(🗣 대화 한도)이 쓴 돈을 셈
      throw e;
    }
    tok.outUSD = outUSD; // 출력(생각 포함) 값: 어디서 돈이 나가는지 보기용
    this.onCost(usd, tok, who || '기타');
    this.lastUsage = tok;
    const paid = e => Object.assign(e, { usd }); // 🔧 v178: 돈은 이미 씀 (부른 쪽 한도 셈용)
    if (res.stop_reason === 'refusal') throw paid(new Error('AI가 이 요청을 거절했습니다'));
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!schema) { if (!tools && who) ngTrack(who, null, text); return { text, usd, sources, searchErrors }; }
    let json; try { json = JSON.parse(text); } catch { json = undefined; }
    if (json !== undefined) { if (who) ngTrack(who, json); return { json, text, usd }; }
    try { return { json: JSON.parse(text), text, usd }; }
    catch { throw paid(new Error('AI 응답을 읽지 못했습니다' + (res.stop_reason === 'max_tokens' ? ' (응답이 잘림)' : ''))); }
  }
}

// 📦 Batch API (반값, 늦게 받음): 급하지 않은 일(거래 뒤 교훈 쓰기)용. 실패하면 부른 쪽이 바로 호출로 바꿈
export async function batchSubmit(llm, reqs) {
  if (!llm.client) throw new Error('Claude API 키가 없습니다');
  const requests = reqs.map(({ id, system, user, schema, effort = 'low', maxTokens = 3000, model }) => {
    const b = llm.build(system, user);
    return { custom_id: id, params: { model: model || llm.model, max_tokens: maxTokens, ...(b.system ? { system: b.system } : {}), messages: b.messages, output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) } } };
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
    const m = r.result?.type === 'succeeded' ? r.result.message : null;
    let json = null, usd = 0;
    if (m) {
      usd = costUSD(m.model, m.usage, true);
      try { json = JSON.parse(m.content.filter(c => c.type === 'text').map(c => c.text).join('')); } catch { json = null; }
    }
    out.push({ id: r.custom_id, json, usd, usage: m?.usage || null });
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
