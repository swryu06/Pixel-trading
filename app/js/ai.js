// AI 나눠 쓰기: 자료 수집 직원(NOVA·TARO·DIANA·LEVI·VIBE)은 Gemini(무료 한도), 토론·결정은 Claude.
// Gemini 키가 없거나, 무료 한도를 다 썼거나, 오류가 나면 그 일은 Claude가 대신 합니다.
import { LLM } from './llm.js';

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const kstDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });

export class GeminiError extends Error {
  constructor(status, msg, kind) { super(msg); this.status = status; this.kind = kind; }
}

// 무료 등급에서 뉴스 검색(구글 검색)이 되는 2.5 Flash를 먼저, 없으면 가장 새 Flash
export function pickGeminiModel(names) {
  const ids = names.map(n => n.replace(/^models\//, ''));
  if (ids.includes('gemini-2.5-flash')) return 'gemini-2.5-flash';
  const flash = ids.map(id => [id, id.match(/^gemini-(\d+(?:\.\d+)?)-flash$/)]).filter(x => x[1]).sort((a, b) => +b[1][1] - +a[1][1]);
  if (flash.length) return flash[0][0];
  return ids.find(id => /^gemini-.*flash/.test(id) && !/image|tts|audio|live|embed/.test(id)) || 'gemini-2.5-flash';
}

export class Gemini {
  // gapSec: 무료 등급은 1분에 5번 정도라 요청 사이를 띄움
  constructor({ apiKey, model = '', gapSec = 13, fetchImpl = globalThis.fetch?.bind(globalThis), store = globalThis.localStorage }) {
    this.key = apiKey; this.model = model; this.gap = gapSec * 1000; this.fetch = fetchImpl; this.store = store;
    this.queue = Promise.resolve(); this.last = 0;
  }
  get exhausted() { try { return this.store?.getItem('pt.geminiOut') === kstDate(); } catch { return false; } }
  markExhausted() { try { this.store?.setItem('pt.geminiOut', kstDate()); } catch { /* 없음 */ } }

  async _req(path, body) {
    let res;
    try {
      res = await this.fetch(`${GEMINI}/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-goog-api-key': this.key, ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) { throw new GeminiError(0, `Gemini에 연결하지 못했습니다 (${e.message})`, 'network'); }
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = null; }
    if (!res.ok) {
      const msg = data?.error?.message || text.slice(0, 200);
      if (res.status === 429) {
        const daily = /per ?day|PerDay|daily/i.test(text);
        if (daily) this.markExhausted();
        const retry = (data?.error?.details || []).find(d => d.retryDelay)?.retryDelay;
        throw Object.assign(new GeminiError(429, `Gemini 무료 한도 초과${daily ? ' (오늘 몫을 다 씀)' : ''}: ${msg}`, daily ? 'daily' : 'rate'), { retryMs: retry ? parseFloat(retry) * 1000 : 0 });
      }
      throw new GeminiError(res.status, `Gemini 오류 ${res.status}: ${msg}`, res.status === 400 ? 'bad' : 'api');
    }
    return data;
  }

  async resolveModel() {
    if (this.model) return this.model;
    try {
      const d = await this._req('models?pageSize=200');
      this.model = pickGeminiModel((d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name));
    } catch (e) { if (e.status === 400 || e.status === 403) throw e; this.model = 'gemini-2.5-flash'; }
    return this.model;
  }

  // 요청 사이 간격 지키기 (동시에 와도 줄 세움)
  _slot() {
    const p = this.queue.then(async () => { const w = this.last + this.gap - Date.now(); if (w > 0) await sleep(w); this.last = Date.now(); });
    this.queue = p.catch(() => {});
    return p;
  }

  async ask({ system, user, schema, tools, maxTokens = 16000 }) {
    if (!this.key) throw new GeminiError(0, 'Gemini 키가 없습니다', 'nokey');
    if (this.exhausted) throw new GeminiError(429, 'Gemini 오늘 무료 한도를 다 썼습니다', 'daily');
    const model = await this.resolveModel();
    const search = !!tools?.some(t => t.name === 'web_search' || t.type?.startsWith('web_search'));
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: Math.max(8192, maxTokens) },
      ...(search ? { tools: [{ google_search: {} }] } : {}),
    };
    if (schema && !search) Object.assign(body.generationConfig, { responseMimeType: 'application/json', responseJsonSchema: schema });
    let d;
    for (let i = 0; ; i++) {
      await this._slot();
      try { d = await this._req(`models/${model}:generateContent`, body); break; }
      catch (e) {
        // JSON 형식 지정이 안 되는 모델이면 형식은 글로 알려 주고 다시
        if (e.kind === 'bad' && body.generationConfig.responseJsonSchema) {
          delete body.generationConfig.responseJsonSchema;
          body.contents[0].parts[0].text += `\n\n아래 JSON 스키마에 맞는 JSON 만 출력하세요:\n${JSON.stringify(schema)}`;
          continue;
        }
        if (e.kind === 'rate' && i < 2) { await sleep(Math.min(60e3, e.retryMs || 15e3)); continue; }
        throw e;
      }
    }
    const cand = d.candidates?.[0];
    if (!cand) throw new GeminiError(0, `Gemini가 답하지 않았습니다 (${d.promptFeedback?.blockReason || '이유 없음'})`, 'empty');
    const text = (cand.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
    const sources = (cand.groundingMetadata?.groundingChunks || []).map(c => c.web).filter(w => w?.uri).map(w => ({ url: w.uri, title: w.title || '', age: '' }));
    const u = d.usageMetadata || {};
    const tok = { input_tokens: u.promptTokenCount || 0, output_tokens: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0) };
    if (!schema) return { text, usd: 0, sources, tok, model };
    const raw = text.replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { return { json: JSON.parse(raw), text, usd: 0, sources, tok, model }; }
    catch { throw new GeminiError(0, 'Gemini 응답을 읽지 못했습니다' + (cand.finishReason === 'MAX_TOKENS' ? ' (응답이 잘림)' : ''), 'parse'); }
  }
}

// 엔진이 쓰는 하나의 창구. ask({ tier }) 에서 tier === 'collect' 이면 Gemini 먼저.
export class AI {
  constructor({ claudeKey, model, collectModel, geminiKey, geminiModel, onCost, onNote, gemini }) {
    this.onCost = onCost || (() => {}); this.onNote = onNote || (() => {});
    this.claude = claudeKey ? new LLM({ apiKey: claudeKey, model, collectModel, onCost: this.onCost }) : null;
    this.gemini = gemini || (geminiKey ? new Gemini({ apiKey: geminiKey, model: geminiModel }) : null);
    this.model = model;
  }
  get ready() { return !!(this.claude || this.gemini); }
  async ask(opts) {
    const g = this.gemini && (opts.tier === 'collect' || !this.claude);
    if (g && !this.gemini.exhausted) {
      try {
        const r = await this.gemini.ask(opts);
        this.onCost(0, r.tok);
        return r;
      } catch (e) {
        if (!this.claude) throw e;
        const msg = `${e.kind === 'daily' ? 'Gemini 오늘 무료 한도를 다 써서' : `Gemini 오류(${e.message.slice(0, 80)})로`} 자료 수집은 Claude가 대신 합니다.`;
        if (msg !== this.lastNote || Date.now() - (this.lastNoteAt || 0) > 10 * 60e3) { this.lastNote = msg; this.lastNoteAt = Date.now(); this.onNote(msg); }
      }
    }
    if (!this.claude) throw new Error(this.gemini ? 'Gemini 오늘 무료 한도를 다 썼습니다. 내일 다시 하거나 Claude 키를 넣어 주세요.' : 'AI 키가 없습니다');
    return this.claude.ask(opts);
  }
}
