// 🚧 v228.223 막힌 매수 세기 (🧠 아이 18시 요약에 [코인·주식 각각 막힌 건수 + 이유 TOP 3] · 대표님 확정 · 읽기 전용 · AI 0원)
//  세기만 함: 매수·매도 판단과 돌려주는 값은 하나도 안 바꿈 (모든 셈은 try 안 · 실패해도 매매 그대로)
//  코인: 회의(심사까지 갔지만 안 산 후보 · 회의가 사려다 막힌 것) · 유진(전담 데스크·기술 길·히스토그램) · 하준(급등 사냥·첫 눌림)
//   같은 코인·같은 이유는 1시간에 1건 (숫자·괄호를 뺀 이유로 비교) · 잠깐 기다림(다른 매수 도는 중·대기 작전)은 막힘이 아니라 안 셈
//  주식: 🇰🇷 국내 3칸 장부의 매수 건너뜀·막힘·거절 + 🇺🇸 거절된 매수·아이 멈춤 (장부는 읽기만 · 유진 주식 두뇌는 따로라 안 셈)
import { load, save } from './store.js';
import { BUY_OUT } from './whynot.js';
import { OUTCOME_LABEL } from './journal.js';
import { BC, BC_WHO, bcWhy } from './blockfmt.js';
// 잠깐 기다림이라 막힘으로 안 셈 (곧 다시 봄)
const SOFT = /다른 .*(?:매수|데스크).* ?중|그새 다른 길|매수 주문이 도는 중|사는 중인 코인|방금 이 코인을 사기 시작|매매 시간 아님|시간 확인 실패|결재·매수 대기|직접 주문 모드/;
export const bcSoft = s => SOFT.test(String(s ?? ''));
export const bcWho = via => (via === 'hunt' ? 'h' : via === 'desk' || via === 'sqzh' || String(via || '').startsWith('tk:') ? 'y' : null);
export const bcRows = () => { try { const a = load(BC.key, []); return Array.isArray(a) ? a.filter(r => r && r.t > 0 && r.m && r.w) : []; } catch { return []; } };
// 한 건 (같은 코인·같은 이유 1시간 안이면 안 셈) → 적었으면 true
export function bcAdd(g, m, why, now = Date.now()) {
  try {
    if (!BC_WHO[g] || !m || !why || bcSoft(why)) return false;
    const w = bcWhy(why), all = bcRows();
    if (all.some(r => r.m === m && r.w === w && now - r.t < BC.sameMs)) return false;
    save(BC.key, [...all.filter(r => now - r.t < 2 * BC.dayMs), { t: now, m, g, w }].slice(-BC.keep)); return true;
  } catch { return false; }
}
// 회의 심사 결과 (agents.js 회의 끝) · 줄 { m, r(멈춘 단계), k(위험 이유), ok, wait, cf, buy } · 통과·대기 작전·표본 감사(기록만)는 막힘 아님
const STEP = Object.freeze({ ace: '승우 관망', risk: '리스크팀 막음', zen: '다인 관망', insp: '다인 감사 안 사기', zocap: '승우 하루 결재 한도' });
export function bcMeet(rows, now = Date.now()) {
  let n = 0;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r?.m || r.ok || r.wait || r.cf || !STEP[r.r]) continue;
    if (bcAdd('m', r.m, `${r.r === 'ace' && r.buy ? '승우 확신 모자람' : STEP[r.r]}${r.k ? ` · ${r.k}` : ''}`, now)) n++;
  }
  return n;
}
// ── 엔진에 붙이기 (engine.js 안 바꿈 · 돌려주는 값 그대로) ──
const NOT_BLK = /^(?:busy|error)$|wait$/; // 기다림·AI 오류는 막힘 아님
const noOf = r => (r && !r.pos && !r.miss && r.no ? (typeof r.why === 'string' && r.why ? r.why : String(r.no)) : '');
export function bcInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.bcInst) return; P.bcInst = 1;
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = async function (...a) { const r = await o.apply(this, a); try { f(a, noOf(r)); } catch { /* 셈만 */ } return r; }; };
  wrap('codeBuy', (a, w) => { const g = bcWho(a[0]?.via); if (g && w) bcAdd(g, a[0].m, w); });
  wrap('deskTry', (a, w) => { if (w) bcAdd('y', a[0], w); });
  wrap('huntTry', (a, w) => { if (w) bcAdd('h', a[0], w); });
  // 회의가 사자고 했는데 주문 단계에서 막힘 (대기 작전·조건 주문이 닿은 것 포함) · 이유는 GUARD 말 (amwait.js 가 회의마다 모은 것) → 없으면 결과 이름
  const p0 = P.propose;
  if (typeof p0 === 'function') P.propose = async function (...a) {
    const cap = this.wnCap, out = await p0.apply(this, a);
    try { const m = a[0]?.market; if (m && out && !BUY_OUT.has(out) && !NOT_BLK.test(out)) setTimeout(() => { try { bcAdd('m', m, cap?.ko?.[m] || OUTCOME_LABEL[out]?.[0] || `주문 단계에서 막힘 · ${out}`); } catch { /* 셈만 */ } }, 0); } catch { /* 셈만 */ }
    return out;
  };
}
