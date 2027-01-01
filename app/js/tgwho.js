// 👤 v228.261 텔레그램 매수 알림에 산 직원 이름 (대표님 요청 · 글만 · AI 0원 · 매매에 영향 없음)
//  notify.js 는 안 바꿈: 알림이 읽는 길 이름표(VIA_TG)에 사람 이름을 채움 → '🟢 매수 솔라나 6,000원 · 👤 유진 (기술: 스토캐스틱) · 손절 … · 실전'
import { VIA_TG } from './notify.js';
import { ENTRY_LABEL } from './journal.js';
import { LANE } from './groupreview.js';
import { nameOf } from './names.js';
import { TECH, tkVia } from './techlanes.js';
const clean = s => String(s || '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').trim();
const MINE = { desk: ['DESK', '데스크'], sqzh: ['DESK', '히스토그램'], hunt: ['TAPE', '급등 사냥'], wait: ['ACE', '회의 · 눌림 대기'], wbreak: ['ACE', '회의 · 돌파 대기'], meet: ['ACE', '회의'] };
export const twName = via => {
  const m = MINE[via]; if (m) return `👤 ${nameOf(m[0])} (${m[1]})`;
  const t = TECH.find(x => tkVia(x.id) === via); if (t) return `👤 ${nameOf('DESK')} (기술: ${clean(t.ko)})`;
  const ko = clean(ENTRY_LABEL[via] || LANE[via]?.[0]); return ko ? `👤 ${nameOf(LANE[via]?.[1] || 'ACE')} (${ko})` : '';
};
export function twInstall(map = VIA_TG) {
  for (const v of new Set([...Object.keys(MINE), ...Object.keys(ENTRY_LABEL), ...Object.keys(LANE), ...TECH.map(t => tkVia(t.id))])) { if (['recon', 'old', 'w'].includes(v)) continue; const n = twName(v); if (n) map[v] = n; } // 잔고 확인으로 찾은 것은 누가 샀는지 몰라 그대로
  return map;
}
