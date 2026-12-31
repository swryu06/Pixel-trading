// 💸 v228.41 진짜 하루 AI 상한: '🧹 직원 AI 비용 기록 초기화'는 st.day.aiKRW 만 0 으로 → 하루 예산이 다시 열림
//  · st.day.aiTrue = 오늘 실제로 쓴 AI 돈 (초기화로 안 줄어듦 · 한국 날짜가 바뀔 때만 0 · engine rollDay 가 새 st.day)
//  · 상한 = max(45,000원, 하루 예산 × 1.5) · 넘으면 오늘은 AI 를 아예 안 부름 (코드 직원·손절·매도는 그대로)
export const AI_TRUE = Object.freeze({ minKRW: 45000, k: 1.5 });
const num = v => (Number.isFinite(+v) ? +v : 0);
export const trueCapKRW = cfg => Math.max(AI_TRUE.minKRW, num(cfg?.aiDailyBudgetKRW) * AI_TRUE.k);
// 오늘 실제 사용액 (예전 기록엔 aiTrue 가 없음 → aiKRW 보다 작게는 안 봄)
export const aiTrueOf = day => Math.max(num(day?.aiTrue), num(day?.aiKRW));
// 비용 한 번 더하기 (aiKRW 에 더한 바로 뒤에 부름)
export function aiTrueAdd(day, krw) {
  if (!day || !(krw > 0)) return;
  day.aiTrue = Math.max(num(day.aiTrue) + krw, num(day.aiKRW));
}
export const aiTrueMsg = cfg => `💸 오늘 진짜 AI 사용 ${Math.round(trueCapKRW(cfg)).toLocaleString()}원 넘음 → 내일까지 AI 멈춤 (코드 직원은 계속)`;
// 막는 이유 ('' = 괜찮음)
export const aiTrueOut = (day, cfg) => (aiTrueOf(day) >= trueCapKRW(cfg) ? aiTrueMsg(cfg) : '');
// 엔진 AI 창구 문지기: 오늘 칸(한국 날짜)이 맞을 때만 막음 · 처음 막을 때 하루 한 번 말함
export function aiTrueGate(eng) {
  try {
    const day = eng?.st?.day; if (!day) return '';
    let today = ''; try { today = eng.ph?.().kst?.date || ''; } catch { today = ''; }
    if (today && day.date && day.date !== today) return ''; // 날짜가 넘어감 → 곧 새 칸 (어제 돈으로 막지 않음)
    const why = aiTrueOut(day, eng.cfg);
    if (why && eng._aiTrueSaid !== day.date) {
      eng._aiTrueSaid = day.date;
      try { eng.ui?.say?.('ACE', why); } catch { /* 말만 (대화·기록 줄) */ }
    }
    return why;
  } catch { return ''; }
}
// 화면 작은 글: 초기화로 칸이 실제보다 작을 때만 '실제 오늘 x원'
export const aiTrueNote = day => { const t = Math.round(aiTrueOf(day)), a = Math.round(num(day?.aiKRW)); return t > a ? `실제 오늘 ${t.toLocaleString()}원` : ''; };
