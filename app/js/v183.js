// 🚦📰 v183 비용 줄이기 (코드 · AI 0원)
//  🚦 토론 전 '살 수 있나' 확인: 회의실(강혁·동헌 토론 · 도현 · 리스크 팀 · 승우)을 부르기 전에, 주문 길(engine.block(ph, market))에서
//   그 코인을 막는 것 중 '회의가 끝나고 대기 작전이 끝날 때까지도 확실히 안 풀리는 것'만 봄. 헷갈리면 안 거름 (살 수 있는 후보를 놓치지 않게)
//   · 🕒 증명된 나쁜 시간대 쉼: 지금부터 PRE.horizonMin 분 동안 5분마다 봐도 계속 쉼일 때만 (대기 작전 60분 + 되튐 10분 + 회의 15분 + 여유)
//   · 업비트 유의·거래지원 종료 공지: 막는 시간이 그 뒤까지 남았을 때만
//   · 🔁 재회의 기다리는 코인: 점수판 1등일 때만 (그래야 이 회의에서 재회의 예약이 바뀌지 않아 주문 길이 확실히 막음) · 재회의 자체엔 안 씀
//   ✗ 안 보는 것: ⚡ 빠른 돌파로 사는 중(몇 초면 풀림) · 시간·한도·현금처럼 회의 전에 이미 본 것 · 부검 규칙·수수료(🔬 회의 전 코드 점검이 이미 봄 · 4번에 1번 시험은 그대로)
//   점수판 줄(TEAM)·직원 점수 기록은 그대로 (근거가 안 바뀜). 아낀 회의 수는 aiSave 에 하루씩
//  📰 기찬 뉴스 재사용 (news.js rssReuse): 새 기사가 없고 새 후보에 그 코인 기사가 없으면 AI 안 부름 → 아낀 수 aiSave
import { load, save, roWatch } from './store.js';
import { cacheByAgent } from './journal.js';
import { BOUNCE } from './engine-rules.js';
import { WAIT_MIN } from './agents.js';

const fin = Number.isFinite;
export const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const dayBack = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 86400e3).toISOString().slice(0, 10);

export const PRE = { meetMin: 15, stepMin: 5, get horizonMin() { return this.meetMin + WAIT_MIN + BOUNCE.maxMin + 5; } };
export const SAVE_KEY = 'aiSave', SAVE_KEEP = 30;
// 회의실 한 번(토론 둘 · 도현 · 승우)에 드는 직원 · 기찬 한 번
export const JUDGE_WHO = ['BULL', 'BEAR', 'ZEN', 'ACE'];

// 🚦 이 후보는 어차피 못 사나 → { kind, why } | null
//  st: 엔진 상태 · hourPaused(ms) → 쉬는 이유 글 · via: 이번 회의 유형 · top: 점수판 1등(AI 직원이 본 후보 중)
export function preBlock(pick, { st = {}, hourPaused = null, via = '', top = false, now = Date.now() } = {}) {
  const m = pick?.market;
  if (!m) return null;
  if (typeof hourPaused === 'function') {
    let why = '';
    try {
      why = hourPaused(now) || '';
      for (let t = PRE.stepMin; why && t <= PRE.horizonMin; t += PRE.stepMin) if (!hourPaused(now + t * 60e3)) why = '';
    } catch { why = ''; }
    if (why) return { kind: 'hour', why };
  }
  const ub = st.upBlock?.[m];
  if (fin(ub) && ub > now + PRE.horizonMin * 60e3) return { kind: 'upbit', why: '업비트 유의·거래지원 종료 공지 (24시간 새로 안 삼)' };
  if (top && via !== 'remeet' && st.reMeet?.market === m) return { kind: 'remeet', why: '🔁 재회의 기다리는 중 (재회의 결론 전엔 이 코인 안 삼)' };
  return null;
}

// 아낀 AI 호출 한 번 더하기 (k: 'pre' 🚦 회의실 · 'news' 📰 기찬)
export function addSave(k, now = Date.now()) {
  if (k !== 'pre' && k !== 'news') return;
  const all = load(SAVE_KEY, {}) || {}, d = kstDay(now), o = (all[d] ||= {});
  o[k] = (o[k] || 0) + 1;
  const days = Object.keys(all).sort();
  for (const x of days.slice(0, Math.max(0, days.length - SAVE_KEEP))) delete all[x];
  save(SAVE_KEY, all);
}
// 최근 n일 합계 + 어림 원 (직원별 한 번 평균 비용 = 💾 캐시 기록의 krw ÷ 호출 수 · 기록이 없으면 원은 null)
export function saveSum(days = 7, now = Date.now()) {
  const all = load(SAVE_KEY, {}) || {}, to = kstDay(now), from = dayBack(to, days - 1);
  let pre = 0, news = 0;
  for (const [d, o] of Object.entries(all)) if (d >= from && d <= to) { pre += +o?.pre || 0; news += +o?.news || 0; }
  let c = {}; try { c = Object.fromEntries(Object.entries(cacheByAgent(dayBack(to, 13)) || {})); } catch { c = {}; }
  const per = w => (c[w]?.n > 0 && c[w]?.krw > 0 ? c[w].krw / c[w].n : null);
  const js = JUDGE_WHO.map(per).filter(v => v != null), judge = js.length ? js.reduce((a, b) => a + b, 0) : null, nova = per('NOVA');
  const krw = (pre && judge == null) || (news && nova == null) ? null : Math.round(pre * (judge || 0) + news * (nova || 0));
  return { pre, news, krw, judge: judge == null ? null : Math.round(judge), nova: nova == null ? null : Math.round(nova) };
}
// 📋 직무표·📸 한 장 요약 줄 [상태, 숫자]
export function saveKit(now = Date.now()) {
  const s = saveSum(7, now);
  return [`🚦 ${s.pre}번 · 📰 ${s.news}번 (7일)`, s.pre + s.news ? (s.krw != null ? `약 ₩${s.krw.toLocaleString()} 아낌` : '원은 비용 기록이 쌓이면') : '아직 없음'];
}
export const saveLine = (now = Date.now()) => { const s = saveSum(7, now); return `🚦 토론 전 걸러 아낀 회의 ${s.pre}번 · 📰 기찬 다시 안 부른 ${s.news}번${s.krw != null && s.pre + s.news ? ` · 약 ₩${s.krw.toLocaleString()}` : ''} (7일)`; };

export const methods = {
  // 🚦 회의(runResearch ctx.canBuy)에서 부름
  canBuy(pick, { top = false } = {}, now = Date.now()) {
    if (roWatch()) return { kind: 'ro', why: '🪟 다른 창에서 매매 중 (이 창은 보기만)' }; // 🔧 v183 회의 중에 보기만 창이 되면 남은 토론·승우도 안 부름 (cycle 은 보기만 창에서 회의를 안 엶)
    try { return preBlock(pick, { st: this.st, hourPaused: t => this.hourPaused?.(t) || '', via: this.via, top, now }); } catch { return null; }
  },
  aiSaved(k) { try { addSave(k); } catch { /* 숫자만 */ } },
  // 📰 전체 코인 이름표 (📰 뉴스 신호와 같은 목록 · 아직 없으면 null → 후보 이름만으로 봄)
  newsAll() {
    const list = this.allM?.list;
    if (!list?.length) return null;
    return list.map(m => ({ market: m, korean_name: this.names?.[m] || '', english_name: this.enNames?.[m] || '' }));
  },
};
