// 엔진이 쓰는 AI 창구. 지금은 Claude 하나만 씁니다.
// ask({ tier: 'collect' }) 는 ⚙의 "자료 수집 직원 모델"로, 나머지(토론·결정)는 "AI 모델"로 갑니다 (llm.js).
import { LLM, batchSubmit, batchFetch } from './llm.js';

export class AI {
  constructor({ claudeKey, model, collectModel, agentModels, onCost, seenStore }) {
    this.onCost = onCost || (() => {});
    this.claude = claudeKey ? new LLM({ apiKey: claudeKey, model, collectModel, agentModels, onCost: this.onCost, seenStore }) : null;
    this.model = model;
  }
  get ready() { return !!this.claude; }
  get caches() { return !!this.claude; } // 🤝 진짜 Claude 면 회의 자료 캐시를 위해 동시 요청을 살짝 엇갈려 보냄
  models(who) { return this.claude?.modelFor(who); } // 직원이 쓰는 모델 (캐시를 나눠 쓸 수 있는지 볼 때)
  async ask(opts) {
    if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요');
    return this.claude.ask(opts);
  }
  // 📦 Batch (반값): 급하지 않은 일
  async batchSubmit(reqs) { if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요'); return batchSubmit(this.claude, reqs); }
  async batchFetch(id) { if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요'); return batchFetch(this.claude, id); }
}
