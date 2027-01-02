// 화면에 보이는 한국 이름과 직책 (내부 키는 영어 그대로)
export const NAMES = {
  SIM: ['시완', '시뮬'], NOVA: ['기찬', '뉴스'], TARO: ['민재', '차트'], DIANA: ['재윤', '돈 흐름'], VIBE: ['영민', '커뮤니티 심리'], LEVI: ['헌재', '파생'],
  BULL: ['강혁', '강세'], BEAR: ['동헌', '약세'], ZEN: ['다인', '판정'], BLITZ: ['다인', '매매'] /* 🧹 v228.133 옛 도현·성안 자리 → 화면 이름은 다인 (키는 그대로) */, GUARD: ['리스크팀', '안전장치'], WATCH: ['지훈', '보유 감시'], TAPE: ['하준', '체결·호가'],
  TARO_CODE: ['민재(코드)', '차트 코드 그림자'], AGGR: ['태오', '공격형 리스크'], NEUT: ['서진', '중립 · 위원회 결론'], CONS: ['민호', '보수형 리스크'], ACE: ['승우', '최종 승인 (승인·수정·기각)'], // 🛡 v229 TradingAgents 리스크 위원회 · 👔 포트폴리오 매니저
  CHIEF: ['수빈', '실장'], // 🧑‍💼 일일 보고 (회의·투표·채점엔 안 들어감)
  INSP: ['다인', '감사 · 계획 (코드)'], // 📝 v229 도현·성안 자리를 합침 · v228.20 계획은 코드 (토론 손절·목표 반영 · 긴 글은 직무표 jobs.js · 사무실 이름표 폭 안)
  BGRD: ['도윤', '블리츠가드 · 스캘핑 검사'], // 🛡 v228.279 새 코드 직원 (blitzguard.js · AI 0원)
  DESK: ['유진', '전담 코인 데스크'], // 🎯 v212 코드 직원 (AI 0원 · 회의·투표·채점엔 안 들어감) // 🔍 코드 검사원 4명을 합친 직원 (AI 0원 · 투표·채점·AI 비용표엔 안 들어감)
};
// 🧾 v228.20 비용 장부에만 따로 적는 일 (직원 명단·AI 지시문·회의엔 안 들어감 · 모델은 원래 직원 설정)
export const SUB_NAMES = Object.freeze({ INSP_REFL: ['다인 교훈', '거래 뒤 교훈 쓰기 (다인 몫)'], ACE_DV: ['🗣 반대 의견', '승우 관망 때 사는 쪽 근거 (Haiku · 승우 몫)'], ACE_REV: ['승우 복기', '수칙 복기 (승우 몫)'], INSPH: ['다인 Haiku 계획', 'Haiku 깊게 계획 그림자 (다인 몫 · 하루 1,000원)'], LAB_EH: ['🔬 은호 연구 (B1)', 'Haiku 실험·💡 아이디어 수첩 (하루 300원)'], LAB_HR: ['🧯 하람 사고 보고 (B1)', 'Haiku 큰 손실 원인 보고 (하루 50원)'], LABM: ['🏛 연구실 회의 (B1)', 'Haiku 연구 회의 (하루 60원)'], YJM: ['🧭 유진·지훈 회의', 'Haiku 손절 복기 회의 (하루 25원)'], YJR: ['🧠 유진 손절 규칙', 'Haiku 손절마다 피할 규칙 하나 (하루 30원)'], TAROH: ['민재 해석 (Haiku)', '차트 코드 숫자 Haiku 깊게 해석 (민재 몫)'], DIANAH: ['재윤 해석 (Haiku)', '돈 흐름 코드 숫자 Haiku 깊게 해석 (재윤 몫)'], LEVIH: ['헌재 해석 (Haiku)', '파생 코드 숫자 Haiku 깊게 해석 (헌재 몫)'], TAROR: ['민재 재정리 (Haiku)', '코드·Haiku 엇갈린 후보 다시 정리 (민재 몫)'], DIANAR: ['재윤 재정리 (Haiku)', '코드·Haiku 엇갈린 후보 다시 정리 (재윤 몫)'], LEVIR: ['헌재 재정리 (Haiku)', '코드·Haiku 엇갈린 후보 다시 정리 (헌재 몫)'] }); // 🤝 v228.84 세 직원 합쳐 하루 1,500원 // 🧯 v228.82 // 🔬 v228.79
export const nameOf = k => NAMES[k]?.[0] || SUB_NAMES[k]?.[0] || k;
export const roleOf = k => NAMES[k]?.[1] || SUB_NAMES[k]?.[1] || '';
// 🔧 v192 화면 이름 한 곳: ⚙ 도현 빼기(zenOff 켬)면 도현(ZEN) 몫으로 기록된 말·노트·상태 줄은 다인(INSP)으로 보여 줌 (기록 키는 'ZEN' 그대로 → 성적·통계 안 깨짐)
//  📝 v229 성안(BLITZ)도 다인에 합침 · 도현 빼기가 유일한 길 → cfg 와 상관없이 ZEN·BLITZ 몫은 늘 다인으로 보여 줌 (기록 키는 그대로)
export const MERGED_WHO = Object.freeze(new Set(['ZEN', 'BLITZ']));
export const dispWho = (k, cfg) => (MERGED_WHO.has(k) ? 'INSP' : k); // eslint-disable-line no-unused-vars
export const dispName = (k, cfg) => nameOf(dispWho(k, cfg));
// AI가 동료를 영어 키(BULL·ZEN 등)로 부른 경우 화면에는 한국 이름으로. 'BULL의'·'[BEAR]'처럼 붙어 있어도 바꿈
const KEY_RE = new RegExp(`(?<![A-Za-z0-9_])(${Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|')})(?![A-Za-z0-9_])`, 'g');
// 화면은 마크다운을 안 그리므로 AI가 쓴 **굵게** 별표도 같이 걷어 냄
// 🧹 v228.133 도현(ZEN)·성안(BLITZ)은 다인에 합쳐짐: AI 글·옛 엔진 글에 남은 옛 이름도 화면엔 다인 (앞 글자가 한글이면 다른 낱말이라 그대로)
export const RETIRED_RE = /(?<![가-힣])(?:도현|성안)/g;
export const noRetired = s => (typeof s === 'string' ? s.replace(RETIRED_RE, '다인') : s);
export const koNames = s => typeof s === 'string' ? noRetired(s.replace(/\*\*([^*\n]+?)\*\*/g, '$1').replace(KEY_RE, k => NAMES[k][0])) : s;
// AI에게 알려 줄 동료 명단: "강혁(BULL, 강세)" …
//  다인(INSP)은 뺌: 증명 전엔 AI 지시문이 예전 그대로여야 함 (증명 뒤 승우에게 가는 한 줄은 '감사관 다인'이라고 스스로 밝힘)
//  🧹 v228.133 AI 지시문은 글자 하나까지 예전 그대로 (옛 이름 도현·성안 · 캐시·증명 안 깨짐) → AI 가 옛 이름을 써도 화면은 koNames 가 다인으로
const AI_OLD = Object.freeze({ ZEN: '도현', BLITZ: '성안' });
export const aiNameOf = k => AI_OLD[k] || nameOf(k);
export const rosterKo = () => Object.entries(NAMES).filter(([k]) => k !== 'GUARD' && k !== 'TARO_CODE' && k !== 'CHIEF' && k !== 'INSP' && k !== 'DESK' && k !== 'BGRD').map(([k, [n, r]]) => `${AI_OLD[k] || n}(${k}, ${r})`).join(', ');

// 💬 콘솔은 짧게: 첫 문장만 (근거 ID [T1] 같은 건 빼고). 길면 눌러서 전체 보기
const SHORT_MAX = 70;
// 🗂 v228.18 회의 머리·후보·📝 다인 계획 줄은 첫 문장(결정·확신·가격)이 길어도 접힌 줄에 다 보이게
//  🔧 v228.21 회의 기록 줄만 (📝 BLITZ 계획서 · 📝 회의 순서 같은 예전 📝 줄은 70자 그대로)
export const HEAD_RE = /^(?:🗂 오늘 회의 #|▶ 후보 \d|📝 .{1,40}? 다인 계획(?::| AI 못 씀| \(코드 · 0원\):))/u; // 🗂 v228.23 다인 코드 계획 줄도 150자 접기
export const HEAD_MAX = 150;
export function shortLine(text) {
  const t = String(text || '').trim();
  const max = HEAD_RE.test(t) ? HEAD_MAX : SHORT_MAX;
  if (t.length <= max) return null;
  const clean = t.replace(/\s*\[[A-Z]{1,3}\d+\]/g, '').replace(/\s+/g, ' ').trim();
  const sents = clean.match(/.+?(?:[.!?](?=\s|$)|$)/g)?.filter(x => x.trim()) || [clean]; // '-2.35%' 같은 소수점에선 안 끊음
  let first = '';
  for (const x of sents) { first = (first + ' ' + x.trim()).trim(); if (first.length >= 20) break; } // '있습니다.' 같은 짧은 꼬리는 다음 문장까지
  if (first.length > max) first = first.slice(0, max - 1).trim() + '…';
  return first.length >= clean.length ? (clean.length <= max ? null : clean.slice(0, max - 1).trim() + '…') : first;
}

// 🔧 v228.18 접힌 콘솔 줄: 펼치면 전체 글만 한 번 (예전엔 접힌 첫 문장이 위에 남아 같은 말이 두 번 보였음 · CSS 가 펼침 때 .sh 를 숨김)
export function foldHtml(text, esc) {
  text = noRetired(text); // 🧹 v228.133 옛 기록 줄에 남은 도현·성안도 다인으로
  const sh = shortLine(text);
  return sh ? `<details class="more"><summary><span class="sh">${esc(sh)}</span> <small class="muted op">＋</small><small class="muted cl">－ 접기</small></summary><span class="full">${esc(text)}</span></details>` : esc(text);
}

// 🗣 기록 거르기 (main.js 기록 탭): 토론 = 강혁·동헌·도현 + ☁️ v228.7 승우 결재 (회의가 승우 판정까지 이어서 보이게)
//  에이전트 = SYS 빼고 토론 직원 빼고 · 승우는 에이전트에도 (예전처럼)
//  📝 v229 회의가 처음부터 끝까지 읽히게: 다인 계획(INSP · 옛 성안 BLITZ) · 리스크 팀(태오·서진·민호)도 토론 탭에 (에이전트 탭에도 그대로)
export const DEBATE_WHO = Object.freeze(new Set(['BULL', 'BEAR', 'ZEN', 'ACE', 'INSP', 'BLITZ', 'BGRD', 'AGGR', 'NEUT', 'CONS']));
//  🗂 v228.18 ZEN 몫(화면엔 다인 · 회의 머리·후보·멈춘 이유 줄)도 에이전트 탭에 (다인 INSP 와 같게)
export const BOTH_WHO = Object.freeze(new Set(['ACE', 'INSP', 'BLITZ', 'BGRD', 'ZEN', 'AGGR', 'NEUT', 'CONS']));
export function logPassOf(filter, who) {
  if (filter === 'all') return true;
  if (filter === 'debate') return DEBATE_WHO.has(who);
  return who !== 'SYS' && (BOTH_WHO.has(who) || !DEBATE_WHO.has(who));
}
