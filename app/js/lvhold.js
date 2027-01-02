// 🎖 v228.283 직급 지킴: 기록을 못 읽은 동안(💽 큰 저장소 못 엶 · 예측 기록 깨짐)에는 직급을 바꾸지 않음 · 채점 0건이면 "적중률 null%" 를 말하지 않음 (화면 말·직급만 · 매매와 무관)
import * as S from './store.js';
import { levels } from './journal.js';

export function lvInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__lvHold || typeof P.checkPromotions !== 'function') return;
  P.__lvHold = 1; const f = P.checkPromotions;
  P.checkPromotions = function (...a) {
    if (S.storeIssue.bigHold || S.storeIssue.bad?.preds) return; // 일부 기록으로 센 직급은 저장도 말도 안 함
    try {
      const now = levels(), old = S.load('levels', {}), q = Object.keys(now).filter(k => now[k].hit == null && (old[k]?.lv || 1) !== now[k].lv);
      if (q.length) { for (const k of q) old[k] = now[k]; S.save('levels', old); } // 채점이 정말 0건: 조용히 맞춤
    } catch { /* 예전대로 */ }
    return f.apply(this, a);
  };
}
