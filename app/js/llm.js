// Claude 호출 (공식 SDK를 폰 브라우저에서 직접 사용). 키는 폰에만 있습니다.
import { Anthropic } from '../vendor/anthropic.mjs';

// $/백만 토큰 (입력, 출력). 웹 검색은 1,000회당 약 $10 (추정).
export const PRICES = {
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

export function costUSD(model, u = {}) {
  const [pi, po] = PRICES[model] || PRICES['claude-opus-5-5'];
  const inTok = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1;
  const searches = u.server_tool_use?.web_search_requests || 0;
  return inTok / 1e6 * pi + (u.output_tokens || 0) / 1e6 * po + searches * SEARCH_USD;
}

// ⚡ 빨리 답해야 할 때 생각 끄기: Sonnet 5.5 는 between_tools (effort high 이하), Haiku 5.5 는 disabled (high 이하)
export const thinkOff = model => model === 'claude-sonnet-5-5' ? { thinking: { type: 'between_tools' } } : model === 'claude-haiku-5-5' ? { thinking: { type: 'disabled' } } : {};
// 📶 연결 끊김(폰 통신 흔들림·잠깐 잠듦): SDK 재시도(짧게 2번)가 다 실패해도 10초·20초 쉬고 두 번 더 시도
//  응답을 받은 오류(400·401·429 등)는 다시 보내지 않음 — 429·5xx 는 SDK가 이미 재시도함
export const NET_WAITS = [10e3, 20e3];
export const isNetErr = e => !e?.status && (e?.name === 'APIConnectionError' || e?.name === 'APIConnectionTimeoutError' || /connection|network|fetch|timed? ?out|load failed/i.test(e?.message || ''));
export async function withNetRetry(fn, waits = NET_WAITS) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= waits.length || !isNetErr(e)) throw e; await new Promise(r => setTimeout(r, waits[i])); }
  }
}
export class LLM {
  constructor({ apiKey, model, collectModel, agentModels, onCost }) {
    this.model = model; this.collectModel = collectModel || ''; this.agentModels = agentModels || {};
    this.onCost = onCost || (() => {}); this.netWaits = NET_WAITS;
    this.client = apiKey ? new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 }) : null;
  }
  // schema 가 있으면 JSON 으로 받습니다. tools 가 있으면(웹 검색) 텍스트로 받습니다.
  // who: 직원 이름. ⚙에서 직원별로 고른 모델이 있으면 그걸 씁니다 (자료 수집 직원만)
  async ask({ system, user, schema, effort = 'medium', tools, maxTokens = 16000, tier, who, model: force, noThink = false }) {
    const model = (PRICES[force] ? force : '') || (PRICES[this.agentModels[who]] ? this.agentModels[who] : '') || (tier === 'collect' && this.collectModel) || this.model;
    if (!this.client) throw new Error('Claude API 키가 없습니다');
    const messages = [{ role: 'user', content: user }];
    const output_config = { effort };
    if (schema) output_config.format = { type: 'json_schema', schema };
    let res, usd = 0; const tok = {}; const sources = []; const searchErrors = [];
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
        const bad = e?.status === 400 ? blockedFrom(e.message) : [];
        if (!bad.length) throw e;
        bad.forEach(d => BLOCKED_DOMAINS.add(d)); // 막힌 사이트는 빼고 한 번 더
        res = await withNetRetry(req, this.netWaits);
      }
      usd += costUSD(res.model || model, res.usage);
      for (const k of ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens']) tok[k] = (tok[k] || 0) + (res.usage?.[k] || 0);
      for (const b of res.content || []) if (b.type === 'web_search_tool_result') {
        if (Array.isArray(b.content)) { for (const x of b.content) if (x.url) sources.push({ url: x.url, title: x.title || '', age: x.page_age || '' }); }
        else if (b.content?.error_code) searchErrors.push(b.content.error_code); // 검색 실패 이유 (횟수 초과, 요청 몰림 등)
      }
      if (res.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: res.content }); // 웹 검색이 길어지면 이어서
    }
    this.onCost(usd, tok, who || '기타');
    if (res.stop_reason === 'refusal') throw new Error('AI가 이 요청을 거절했습니다');
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!schema) return { text, usd, sources, searchErrors };
    try { return { json: JSON.parse(text), text, usd }; }
    catch { throw new Error('AI 응답을 읽지 못했습니다' + (res.stop_reason === 'max_tokens' ? ' (응답이 잘림)' : '')); }
  }
}

// 텍스트 끝의 ```json 블록을 꺼냄 (웹 검색 응답용)
export function tailJSON(text) {
  const m = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop();
  const raw = m ? m[1] : (text.match(/\{[\s\S]*\}\s*$/) || [])[0];
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
