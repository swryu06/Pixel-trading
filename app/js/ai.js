// 엔진이 쓰는 AI 창구. 지금은 Claude 하나만 씁니다.
// ask({ tier: 'collect' }) 는 ⚙의 "자료 수집 직원 모델"로, 나머지(토론·결정)는 "AI 모델"로 갑니다 (llm.js).
import { LLM, batchSubmit, batchFetch } from './llm.js';
import { csAsk } from './cheapsh.js';

export class AI {
  constructor({ claudeKey, model, collectModel, agentModels, onCost, seenStore, gapStore, onWarn }) {
    this.onCost = onCost || (() => {});
    this.claude = claudeKey ? new LLM({ apiKey: claudeKey, model, collectModel, agentModels, onCost: this.onCost, seenStore, gapStore, onWarn }) : null; // 🧠 v226.17 onWarn: 5.6 못 씀 알림
    this.model = model;
    this.gate = null; // 💸 v228.41 진짜 하루 AI 상한 (엔진이 닮) · 이유 글이 오면 AI 를 안 부름
  }
  _gate() { let g = ''; try { g = this.gate?.() || ''; } catch { g = ''; } if (g) throw Object.assign(new Error(g), { aiTrue: true }); }
  get ready() { return !!this.claude; }
  get caches() { return !!this.claude; } // 🤝 진짜 Claude 면 회의 자료 캐시를 위해 동시 요청을 살짝 엇갈려 보냄
  models(who) { return this.claude?.modelFor(who); } // 직원이 쓰는 모델 (캐시를 나눠 쓸 수 있는지 볼 때)
  async ask(opts) {
    if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요');
    this._gate(); // 💸 v228.41
    return csAsk(this.claude, opts); // 🧪 v204 기찬·영민 정리 요청만 싼 모델 그림자 비교 (나머지는 그대로)
  }
  // 📦 Batch (반값): 급하지 않은 일
  async batchSubmit(reqs) { if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요'); this._gate(); return batchSubmit(this.claude, reqs); }
  async batchFetch(id) { if (!this.claude) throw new Error('설정에서 Claude 키를 넣어 주세요'); return batchFetch(this.claude, id); }
}
