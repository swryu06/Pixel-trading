// 📢📦 v204 코드 매수 공통 길 (AI 0원): 📢 업비트 상장 공지 매매 · 📦 박스권 그리드가 같이 씀
//  ⚡ 빠른 돌파(engine-fast.js fastBuy)와 같은 안전 길: block(브레이커·하루 손실·보유 수·하루 횟수·🛡·🕒·📅) · 🧭 매수 유형 성적 쉼 · 현금 · 하루 손실 남은 돈 · 손실 한도
//  · 크기 = 평소 계획(sizePlan) × sizeK (0.5) · 빗썸 최소 5,000원 · 같은 코인을 다른 길과 같이 사지 않게 (보유·결재·⚡ 사는 중·매수 잠금)
//  · 보유는 own(정한 계획으로만 팖: 매도 회의·약한 신호 회의 없음) · 손절은 늘 risk.checkExit 가 먼저
//  🔀 v201~v204 합침: 🔁 익절 뒤 재진입 · 🆕 신규 상장(v203 reentry.js 의 codeBuy)도 이 한 길을 씀 → 두 판의 막힘을 전부 합침
//   · 모든 코드 매수: 직접 주문 · 매매 시간 · 새 매수 멈춤 · 자동 매수(오토 모드·스캘핑)만 · ⚡ 빠른 돌파·📐 코드 매수·다른 코드 매수 중 · 매수 잠금 · 보유 · 🧨 · 결재 대기 · 회의가 방금 삼 · 오토 모드 한도 · block
//   · 🔁·🆕 (via 없거나 reentry·newlist): 회의 중 · 어떤 결재 대기든 · ⚙ 고른 코인만 · 하루 RE.codeDay 번 · 동시 RE.codeOpen 개 · 사기 직전 1~3호가 깊이 · 📐 손절 폭 상한 1.2% (🔧 v199 suCapOf)
//   · 🔧 v199: 하루 손실 남은 돈은 dayUnreal · 안 사졌으면(nofill) 오늘 매수 횟수·오토 모드 횟수·코드 횟수를 돌려줌 · AI 예산은 안 봄 (코드 매수는 AI 0원)
import { mxGet, MX } from './macross.js'; // 🧵 v228.227
import { sizePlan, roundTripPct } from './risk.js';
import { tickWiden, tickNo } from './tickfix.js'; // 📐 v228.111 손절·목표 호가 3칸↑
import { uid, styleFields } from './engine-rules.js';
import { capOf, suCapOf, rdBlocked, suOn } from './setups.js';
import { isScalp } from './sim.js';
import { beTuneFor, bePlusPos } from './entry.js';
import * as J from './journal.js';
import { ybCool } from './yjbuy.js'; // 🚀 v228.220
import { huntWeak } from './huntbtc.js'; // 🔥 v228.234
import { isYjCoin, yjCoolNo, nightSmall, NIGHT_KRW } from './yjguard.js'; // ⏸ v228.206
import { HT, htOn } from './huntight.js'; // 🔥🔒 v228.211 하준 매수 체결 60% 하나로
import { yfGate } from './yjfinal.js'; // 🏁 v228.209
import { ttOn, ttKo, yaLane, yaSoft, slRestOn, TAG } from './twotier.js'; // 🚦 v228.258
import { noteFill } from './slippage.js'; // 🔬 v200 체결 기록 · 📖 bookSkip
import { RE, CODE_VIA } from './reentry.js'; // 🔁🆕 v203 코드 매수 길 하루 횟수 · 동시 보유 상한 (부를 때만 읽음)
import { s2Gate, isS2 } from './s2live.js'; // 🟢 v208 새 매매법: 자리별 3일 쉼 · 첫 20번 ×0.5
import { NM } from './nearmiss.js'; // ⏳ v206 한 봉 더 보기: 하루 횟수 따로 (🔁·🆕 몫을 안 뺏음)
import * as AL from './allin.js'; // 🚀④ 쉼 맛보기
import { DW, wideK } from './deskwide.js'; // 📏 유진 넓은 손절 (크기 ×1.2÷손절%)
import { ycEval, ycSize, ycTag, ycWhy } from './yjcontra.js'; // 🎯 v228.178 유진 반박 점수
import { daHead, daProfitNo, daBeNo, daRoom, DA_ROOM_MIN, daMark } from './deskadd.js'; // ➕ v228.62 유진 보유 코인 추가 매수

const fin = Number.isFinite;
// 크기: 평소 계획 × k (빗썸 최소 5,000원 아래면 안 삼)
export function codeSize(sz, k = 0.5) {
  if (sz.reject && !/최소 크기/.test(sz.reject)) return sz;
  const krw = Math.floor(sz.krw * k), out = { ...sz, krw, sizeK: k, maxLossKRW: Math.round(sz.maxLossKRW * k) };
  delete out.reject; delete out.raisedFrom;
  if (krw < 5000) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  return out;
}

// 🔧 점검 ①② 크기 키우기 합계 · 마지막 한도 (대표님 승인: '키움은 다 합쳐 ×1.5 까지 · 키워도 한 코인 한도·한 번 손실·하루 손실·현금 안')
//  키움 배수: o.upK (📐 🤝 겹침 ×1.5) · o.szx.gu (🧭 유진 ⬆ 키우기 ×1.15) · o.szx.lm (📌 연구소 메모 ✅ ×1.15) → 곱 ≤ SZX.upCap (넘으면 그만큼 줄임)
export const SZX = Object.freeze({ upCap: 1.5 });
export function szUp(o = {}) {
  const f = x => (fin(+x) && +x > 1 ? +x : 1), z = o.szx && typeof o.szx === 'object' ? o.szx : {};
  const up = f(o.upK) * f(z.gu) * f(z.lm) * f(z.mc);
  return { up: Math.round(up * 1e4) / 1e4, k: up > SZX.upCap + 1e-9 ? SZX.upCap / up : 1 };
}
// 마지막 한도 (순수): 크기 × k 뒤에 다시 — 한 코인 한도(byCap) · 한 번 손실(riskPerTradePct · 하루 손실 남은 돈) · 현금 × 0.995 · 코드 몫 남은 자리(room)
//  sz: { krw, stopPct } · 돌려줌 { krw, maxLossKRW, cut: [이유] }
export function codeCap(sz, { cfg = {}, eq = 0, cash = Infinity, lossLeft = Infinity, room = Infinity } = {}) {
  const rt = roundTripPct(cfg), sl = +sz?.stopPct > 0 ? +sz.stopPct : 0, cut = [];
  let krw = Math.floor(+sz?.krw || 0);
  const lim = [
    ['한 코인 한도', eq > 0 ? eq * (+cfg.maxPositionPct || 100) / 100 : Infinity],
    ['한 번 손실 한도', eq > 0 && sl > 0 ? Math.min(eq * (+cfg.riskPerTradePct || 0) / 100, lossLeft) / ((sl + rt) / 100) : Infinity],
    ['하루 손실 남은 돈', sl > 0 && fin(lossLeft) ? Math.max(0, lossLeft) / ((sl + rt) / 100) : Infinity],
    ['현금', fin(cash) ? cash * 0.995 : Infinity],
    ['한 코인 남은 자리', fin(room) ? Math.max(0, room) : Infinity],
  ];
  for (const [w, v] of lim) if (fin(v) && krw > Math.floor(v)) { krw = Math.max(0, Math.floor(v)); cut.push(w); }
  return { krw, maxLossKRW: Math.round(krw * (sl + rt) / 100), cut };
}

// 🔁🆕 v203 길인가 (via 를 모르면 엄한 쪽)
export const codeStrict = via => !via || CODE_VIA.includes(via) || via === NM.via || via === S2_VIA || via === 'desk' || via === 'hunt' || via === 'sqzh'; // 🗜 v226.29 유진 히스토그램도 엄한 쪽 · 🟢 v211 매매법 코드 매수 · 🎯 v212 전담 데스크도 엄한 쪽 (손절 폭 상한 1.2% · 회의 중·결재 대기 안 삼) // ⏳ v206 한 봉 더 보기도 엄한 쪽
// 🎯 v228.26 코드 길 (대표님: "유진이 3일째 매수가 없어 · 총동원"): 회의 중·다른 코인 결재 대기에도 삼 · 🔁·🆕·모르는 길은 예전처럼 엄하게
//  그대로: 같은 코인(보유·apM·codeIn·fastIn·csIn · 🤝 v228.32 결재 대기는 코드 길이면 삼) · buyN(회의 결재·선발대 주문이 도는 중) · 새 매수 멈춤 · 브레이커·하루 손실·보유 수·하루 횟수(block) · 길마다 보유·횟수 · 손절 폭 상한
//  회의 결재 매수는 주문 직전 codeDone 으로 이 매수가 끝나길 기다린 뒤 block(보유 수·하루 횟수)·cashFit(현금)를 다시 봄
export const CODE_LANES = Object.freeze(['desk', 'hunt', 'sqzh', 's2code', 'nearMiss']);
export const codeLane = via => CODE_LANES.includes(via);
// 🤝 v228.225 코인 3갈래 이름표: 회의(meeting) · 유진(yujin: 🎯 데스크·🗜·📐 기술) · 하준(hajun: 🔥) · 그 밖 코드 길(code)은 예전 규칙 그대로
export const laneTeam = via => (via === 'hunt' ? 'hajun' : via === 'desk' || via === 'sqzh' || (typeof via === 'string' && via.startsWith('tk:')) ? 'yujin' : codeLane(via) ? 'code' : 'meeting');
export const TEAMS = Object.freeze(['meeting', 'yujin', 'hajun', 'code']);
export const teamOf = p => (TEAMS.includes(p?.team) ? p.team : laneTeam(p?.via));
// 이 길(via)이 지금 이 코인을 살 수 있나: '' = 아무도 안 가짐 · { sib } = 다른 갈래만 가짐 (따로 제 몫을 삼) · { no } = 이미 보유
//  유진·하준만 · 직접 주문·다른 모드·결과를 모르는 매수(intent)·같은 갈래가 있으면 예전처럼 막음
export function laneHeld(ps, m, via, mode) {
  const h = (ps || []).filter(p => p?.market === m); if (!h.length) return '';
  const t = laneTeam(via);
  if ((t !== 'yujin' && t !== 'hajun') || h.some(p => p.mode !== mode || p.mode === 'hand' || p.srv || p.intent || teamOf(p) === t)) return { no: '이미 보유' };
  if (t === 'yujin') return { no: '이미 보유 (다른 팀)' }; // 🔒 v228.238 대표님 결정: 회의·하준 등이 가진 코인은 유진이 안 겹쳐 삼 (하준은 예전 그대로)
  return { sib: h[0] };
}
export const S2_VIA = 's2code', S2_DAY = 6, S2_OPEN = 2; // 하루 횟수는 따로 st.day.nm / s2 / desk
const dayKey = via => (via === NM.via ? 'nm' : via === S2_VIA ? 's2' : via === 'desk' ? 'desk' : via === 'hunt' ? 'hunt' : via === 'sqzh' ? 'sqzh' : 'code'); // 🗜 v226.29 하루 횟수 따로 (데스크 몫과 따로) // 🎯 v212 데스크 · 🔥 v219 급등 사냥 하루 횟수 따로

// 🔧 v209 주문 직전 마지막 확인: 기다린 사이(5분봉·현금 조회) 다른 길이 샀거나 브레이커·하루 손실·보유 수·새 매수 멈춤·오토 모드 한도가 걸렸나
//  key: 자기 잠금(fastIn·codeIn)은 잠깐 빼고 봄 (자기 자신 때문에 막히지 않게 · 동기라 그사이 다른 길이 못 끼어듦) · '' 이면 됨
// 🔧 v222 보유 + 결과를 모르는 매수(보유가 될 수 있음) · 길마다 보유 수 셀 때
export const openOf = eng => { try { return typeof eng?.openAll === 'function' ? eng.openAll() : eng?.st?.positions || []; } catch { return eng?.st?.positions || []; } };
export function lastNoOf(eng, m, key, add = null, same = false) { // ➕ v228.62 add: 더 살 보유 ('이미 보유'·보유 수에서 뺌 · 하루 횟수는 +1) · 🔧 점검 same: 같은 매수의 나머지 (📐 나머지 반 · 하루 횟수 +1 로 안 봄)
  const v = eng[key]; eng[key] = null;
  try { return (eng.st?.kill ? '새 매수 멈춤' : '') || (add ? eng.block(eng.ph(), m, add, !!same) : eng.block(eng.ph(), m)) || eng.autoWhy?.(0, m) || ''; } catch (e) { return `확인 실패: ${e?.message || e}`; } finally { eng[key] = v; }
}

export const methods = {
  // 🔧 v204 검사: 회의 결재·선발대·✂ 나머지가 코드 매수 주문이 끝나길 기다림 (그 매수가 보유 수·하루 횟수에 들어간 뒤 block 이 봄)
  async codeDone(ms = 120e3) { for (const t0 = Date.now(); this.codeIn && Date.now() - t0 < ms;) await new Promise(r => setTimeout(r, 50)); return !this.codeIn; }, // 🔧 v225 검사: 🎯 단계별 매수 (20 + 2×10초 + 취소 확인) 도 끝날 때까지 기다림
  // 코드 매수를 못 하는 이유 ('' 이면 됨) · via: 매수 유형 (🔁·🆕 은 더 엄하게)
  //  o.anyAuto: ⏳ 그림자 줄도 실제 매수와 같은 후보만 적게 (자동 매수 여부만 빼고 봄)
  codeNo(m, now = Date.now(), via = null, o = {}) {
    if (this.cfg.mode === 'hand') return '직접 주문 모드는 안 씀';
    try { if (this.ph().phase !== 'trade') return '매매 시간 아님'; } catch { return '시간 확인 실패'; }
    if (this.st.kill) return '새 매수 멈춤';
    if (!o.anyAuto && !(this.autoOn || (this.scalpAuto ?? isScalp(this.cfg)))) return '자동 매수가 아님'; // 🔀 v203 (결재 모드에선 코드가 혼자 안 삼)
    if (this.fastIn || this.clIn) return '다른 빠른 매수 중';
    if (this.codeIn || this.csIn) return '다른 코드 매수 중'; // 🔀 v205 ⚡ 차트 신호도 (codeIn 을 같이 잡음)
    if (this.buyN > 0) return '회의·선발대 매수 주문이 도는 중';
    const add = via === 'desk' && o.add && this.st.positions.includes(o.add) && o.add.market === m && this.st.positions.filter(p => p.market === m).length === 1 ? o.add : null; // ➕ v228.62 유진 보유 코인 추가 매수 (그 보유 하나만)
    const lh = add ? '' : laneHeld(openOf(this), m, via, this.cfg.mode); if (lh?.no) return lh.no; // 🤝 v228.225 다른 갈래 보유는 안 막음 (제 몫 따로 · 합친 한도는 아래 lotRoom)
    const sk = add || lh?.sib || null;
    const ya = !add && yaLane(this.cfg, via); // 🔁 v228.260 유진 상시 가동: 여기서 안 막고 codeBuy 가 6,000원으로
    if (!add && (!ya || slRestOn(this.cfg) /* 😴 v228.268 */) && isYjCoin(via)) { let w = ''; try { w = yjCoolNo(J.trades(), m, now); } catch { w = ''; } if (w && !ybCool(this, m, J.trades(), now, via) /* 🚀 v228.220 쿨다운 예외 */) return w; } // ⏸ v228.206 손절 쿨다운 통합 (유진 모든 길 30분)
    if (!ya && this.cfg.chartScalp !== 'off' && rdBlocked(m, now)) return '🧨 진짜 하락 30분'; // 🔧 v204 검사: ⚡ 빠른 돌파와 같게
    if (this.st.pending?.market === m && !codeLane(via)) return '이 코인 결재·매수 대기 중'; // 🤝 v228.32 코드 길은 회의가 같은 코인을 결재 대기 중이어도 먼저 삼 (회의 승인은 한 코인 한도 안 따로 '회의 몫')
    if (this.apM?.m === m && now - this.apM.at < 180e3) return '회의가 방금 이 코인을 사기 시작함';
    const au = this.autoOn ? this.st.auto : null;
    if (au?.maxBuys && au.bought >= au.maxBuys) return `오토 모드 매수 ${au.maxBuys}번을 다 씀`;
    if (au?.coins?.length && !au.coins.includes(m.replace(/^KRW-/, ''))) return '오토 모드에서 고른 코인이 아님';
    if (codeStrict(via)) { // 🔁🆕 v203
      if (this.busy && !codeLane(via)) return '회의 중'; // 🎯 v228.26 코드 길(🎯·🔥·🗜·🟢·⏳)은 회의 중에도 삼 (AI 0원 · 같은 코인 잠금·보유 수·하루 횟수·손실은 그대로)
      if (this.st.pending && !codeLane(via)) return '결재·매수 대기 중'; // 🎯 v228.26 코드 길은 다른 코인 결재 대기면 삼 · 🤝 v228.32 같은 코인도 (회의 몫은 lots.js 가 한도 안으로)
      if (this.cfg.coinMode === 'only' && !(this.cfg.favorites || []).includes(m.replace(/^KRW-/, ''))) return '⚙ 고른 코인만 모드에서 고른 코인이 아님'; // 🔧 v203 검사
      if (via === 'desk') { const dn = typeof this.deskNo === 'function' ? this.deskNo(m, now, { ...(o.trial ? { trial: 1 } : {}), ...(o.fam ? { fam: o.fam } : {}), ...(o.sc ? { sc: 1 } : {}) /* 🧠 v228.70 점수 매수 */, ...(add ? { add } : {}) }) /* 🟡 유진 시험 매수 · 🟢 v228.68 종류 증명 · ➕ 추가 매수 */ : '전담 데스크 없음'; if (dn) return dn; } // 🎯 v212 데스크 보유 수·코인 쉼·증명
      else if (via === 'sqzh') { const sn = typeof this.sqzhNo === 'function' ? this.sqzhNo(m, now) : '🗜 히스토그램 없음'; if (sn) return sn; } // 🗜 v226.29 유진 히스토그램: 보유 2·하루 8·증명·유의 (데스크 보유 수·증명과 따로)
      else if (via === 'hunt') { const hn = typeof this.huntNo === 'function' ? this.huntNo(m, now) : '급등 사냥 없음'; if (hn) return hn; } // 🔥 v219 하준 급등 사냥: 보유 2·하루 20·쉼·관문·늦은 추격·유의
      else if (via === NM.via) { // ⏳ v206 검토: 하루 횟수·보유 수 따로 (🔁 재진입·🆕 신규 상장 몫을 안 뺏음)
        if ((this.st.day?.nm || 0) >= NM.day) return `오늘 ⏳ 아깝게 떨어진 코인 매수 ${NM.day}번을 다 씀`;
        if (openOf(this).filter(p => p.via === NM.via).length >= NM.maxOpen) return `⏳ 아깝게 떨어진 코인 보유는 ${NM.maxOpen}개까지`;
      } else if (via === S2_VIA) { // 🟢 v211 매매법 코드 매수: 하루 횟수·보유 수 따로
        if ((this.st.day?.s2 || 0) >= S2_DAY) return `오늘 🟢 매매법 코드 매수 ${S2_DAY}번을 다 씀`;
        if (openOf(this).filter(p => p.via === S2_VIA).length >= S2_OPEN) return `🟢 매매법 코드 매수 보유는 ${S2_OPEN}개까지`;
      } else {
        if ((this.st.day?.code || 0) >= RE.codeDay) return `오늘 코드 매수(🔁·🆕) ${RE.codeDay}번을 다 씀`;
        if (openOf(this).filter(p => CODE_VIA.includes(p.via)).length >= RE.codeOpen) return `코드 매수(🔁·🆕) 보유는 ${RE.codeOpen}개까지`;
      }
    }
    try { return (sk ? this.block(this.ph(), m, sk, false) : this.block(this.ph(), m)) || ''; } catch (e) { return `확인 실패: ${e.message}`; } // ➕ 더 사기: 그 보유는 '이미 보유'·보유 수에서 뺌 (하루 횟수는 +1 로 봄)
  },
  // o: { m, name, px(매도호가), last, stopPct, targetPct, sizeK|size, via, tag, thesis, who, text, extra(보유에 붙일 것), maxKRW, depth, spread, su, scalp, noUp(🧱 벽으로 크기 안 키움) }
  //  onBuy: 산다고 정한 뒤 한 번 (🔁·🆕 코인별 횟수 · 되돌리는 함수를 돌려주면 nofill 때 부름) · 돌려줌: { pos, id, krw } | { no }
  async codeBuy(o, now = Date.now(), onBuy = null) {
    const name = o.name || this.names?.[o.m] || o.m.slice(4), strict = codeStrict(o.via), tg = o.tag === 'listing' ? '🆕' : o.tag === 'reentry' ? '🔁' : o.tag || '🤖';
    const bo0 = this.brdOrd; this.brdOrd = true; let no; try { no = this.codeNo(o.m, now, o.via, { ...(o.trial && o.via === 'desk' ? { trial: 1 } : {}), ...(o.fam && o.via === 'desk' ? { fam: o.fam } : {}), ...(o.sc && o.via === 'desk' ? { sc: 1 } : {}), ...(o.add && o.via === 'desk' ? { add: o.add } : {}) }); } finally { this.brdOrd = bo0; } // 🔧 v228.31 검사: 실제 매수 시도만 🌊 시장 폭 유령 · 🟡 유진 시험 매수 (데스크 몫 자격을 다시 봄)
    if (no) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (${no})`); return { no }; }
    const add = o.via === 'desk' && o.add ? o.add : null; // ➕ v228.62 (codeNo 가 그 보유 하나뿐인지 봄)
    if (!(o.px > 0) || !(o.stopPct > 0) || !(o.targetPct > 0)) return { no: '계획 없음' };
    const ya = !add && yaLane(this.cfg, o.via), sf = k => { const L = String(o.ai?.tt || '').split(',').filter(Boolean); if (!L.includes(k)) L.push(k); o = { ...o, sm: 1, ai: { ...(o.ai || {}), tt: L.join(',') } }; }; // 🔁 v228.260 막지 않고 6,000원
    if (ya) for (const k of yaSoft(this, o.m, o.via, now)) sf(k);
    const cap0 = strict ? Math.min(capOf(this.cfg), suCapOf(this.cfg)) : capOf(this.cfg); // 🔧 v199 📐 자리로 사는 🔁·🆕 은 손절 폭 상한 1.2%도
    // 📏 유진 넓은 손절 (via 'desk' · o.wide = ATR 맞춘 상한 ≤ 2.5): 상한은 손실 한도(capOf)보다 넓히지 않음 · 손절이 1.2% 보다 멀면 아래에서 크기 ×(1.2÷손절%)
    const wcap = strict && o.via === 'desk' && fin(+o.wide) && +o.wide > 0 ? Math.min(capOf(this.cfg), +o.wide, DW.max) : 0, cap = Math.max(cap0, wcap);
    const wide = wcap > 0 && o.stopPct > DW.base + 1e-9;
    if (o.stopPct > cap + 1e-9) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (🛑 손절 −${o.stopPct}% > 한도 ${cap}%)`); return { no: '손실 한도' }; }
    if (!add && !o.yf && isYjCoin(o.via)) { let g = null; try { g = await yfGate(this, o.m, J.trades(), now, o.via === 'hunt' && htOn(this.cfg) ? { pass: HT.brPct, b: o.fb } : {}); } catch { g = this.cfg.tkFlow55 === 'on' ? { no: '관문 확인 실패' } : null; } if (g?.no && ya) sf(g.k || 'unk'); else if (g?.no && g.k && g.k !== 'black' && o.via !== 'hunt' && ttOn(this.cfg)) o = { ...o, sm: 1, ai: { ...(o.ai || {}), tt: g.k } }; /* 🚦 v228.258 6,000원으로 통과 (하준은 예전 그대로) */ else if (g?.no) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (${g.no})`); return { no: g.no }; } } // 🏁 v228.209 유진 매수 관문 (o.yf: 📐 길이 방금 봄)
    if (suOn(this.cfg) && typeof this.fastRd === 'function') { const u = await this.fastRd(o.m, now); if (u > now && ya) sf('rd'); else if (u > now) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (🧨 진짜 하락 30분 · 방금 5분봉 확인)`); return { no: '🧨 진짜 하락 30분' }; } } // 🔧 v204 검사
    let mc = null; // 🧵 v228.227 유진 새 매수: 여러 시간봉 이평선이 바로 아래 겹치면 크기 ×1.2 (다른 키움과 합쳐 ×1.5 까지 · 막지 않음 · 못 읽으면 예전 크기)
    if (!add && laneTeam(o.via) === 'yujin' && this.cfg.maCross !== 'off') { try { mc = await mxGet(this.api, o.m, o.px, now); } catch { mc = null; } }
    if (mc?.ok) { o = { ...o, sizeK: +(o.sizeK ?? o.size ?? 0.5) * MX.k, szx: { ...(o.szx || {}), mc: MX.k } }; this.log?.(`${tg} ${name}: 🧵 이평선 ${mc.n}개 겹침 (${mc.ko}) → 가산점 ×${MX.k} (합쳐 ×${SZX.upCap}까지)`); }
    if (this.codeIn || this.csIn || this.fastIn || this.clIn || this.buyN > 0) return { no: '그새 다른 길이 사기 시작함' };
    const off = J.entryOff(this.cfg, o.via, now, () => ({ market: o.m, price: o.px, stopPct: o.stopPct, targetPct: o.targetPct, mode: this.cfg.mode }));
    let lp = null; // 🚀④ 유형 쉼 → 🧪 맛보기 ×0.5 (유형마다 하루 3번 · ⚙ restProbe · 맛보기 최근 10번 합계 < 0 → 3일 끔)
    if (off) { const pk = AL.probeOk(this.cfg, o.via, '', now); if (!pk.ok && ya) sf('rest'); else if (!pk.ok) { this.log?.(`🧭 ${tg} ${name}: ${J.ENTRY_LABEL[o.via] || o.via} 성적이 나빠 쉬는 중 (${off.why} · ${pk.why})`); return { no: `성적 쉼 (${off.why})` }; } if (pk.ok) { lp = pk; this.log?.(`🧪 ${tg} ${name}: ${J.ENTRY_LABEL[o.via] || o.via} 쉬는 중이지만 맛보기 ×${pk.k} (오늘 ${pk.used + 1}/${pk.cap})`); } }
    const aiTag = o.ai || lp ? { ...(o.ai || {}), ...(lp ? { rp: 1, lane: o.via } : {}) } : null; // 🚀 일지 꼬리표
    let s2 = null; try { s2 = isS2(o.su) ? s2Gate(o.su, J.trades(), this.cfg.mode, now) : null; } catch { s2 = { half: true, m: 0.5 }; }
    if (s2?.rest && ya) sf('rest'); else if (s2?.rest) { this.log?.(`😴 ${tg} ${name}: 새 매매법 ${o.su} 쉬는 중 (${s2.rest.why})`); return { no: `새 매매법 쉼 (${s2.rest.why})` }; }
    let yc = null; try { yc = ycEval(o, this.cfg || {}, J.trades(), now); for (const l of yc?.say || []) this.ui?.say?.('DESK', l); } catch { yc = null; } // 🎯 v228.178 유진 반박 점수 (yjcontra.js · 연습이면 꼬리표만 · 실전이면 ×0.75·×0.5·안 삼)
    if (yc?.skip && ya) { sf('yc'); yc = null; } else if (yc?.skip) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (🎯 유진 반박 ${yc.r.length}개: ${ycWhy(yc.r)})`); return { no: `🎯 유진 반박 ${yc.r.length}개 (${ycWhy(yc.r)})` }; }
    this.codeIn = o.m;
    const lock = fn => (typeof this.buyLock === 'function' ? this.buyLock(fn) : fn()); // ⚡ 매수 잠금: 도는 동안 빠른 돌파는 안 삼
    let counted = false, undo = null, addRoom = 0;
    try { return await lock(async () => {
      const cash = await this.broker.cashKRW(this.st);
      const base = this.st.day.startEquity || this.equity();
      const lossLeft = base * this.cfg.dailyLossPct / 100 + this.st.day.realized + (this.dayUnreal ? this.dayUnreal() : this.unrealized()); // 🔧 v199 오늘 손실용 평가 손익
      const px = o.px, scalp = o.scalp ?? strict, eq = Math.min(this.equity(), this.cfg.capitalKRW * 2);
      const uz = szUp(o), k0 = +(o.sizeK ?? o.size ?? 0.5), kU = uz.k < 1 ? Math.round(k0 * uz.k * 1e6) / 1e6 : k0; // 🔧 점검 ② 키움 곱 ≤ ×1.5
      const sz0 = sizePlan({ price: px, plan: { stop_price: px * (1 - o.stopPct / 100), target_price: px * (1 + o.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: eq, cash, guardMult: 1, dayLossLeftKRW: lossLeft, scalp }), sz = codeSize(sz0, kU * (s2?.half ? s2.m : 1) * (lp ? lp.k : 1)); // 🟢 v208 새 매매법 첫 20번 ×0.5
      if (ya && +o.msK > 0 && sz.reject && !sz0.reject && sz.krw > 0) { delete sz.reject; if (!o.sm) sf('small'); } // 🔗 v228.263 신호가 겹쳤는데 줄이기 때문에 5,000원 밑 → 아래에서 겹침 금액으로 (한도·하루 손실·현금은 그대로 봄)
      if (sz.reject) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (${sz.reject})`); return { no: sz.reject }; }
      if (sz.stopPct > cap + 1e-9) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (🛑 손절 −${sz.stopPct}% > 한도 ${cap}%)`); return { no: '손실 한도' }; }
      if (wide) { // 📏 크기는 1.2% 손절로 정한 금액 × (1.2 ÷ 실제 손절%) → 손절까지 잃는 돈 ≤ 같은 크기 1.2% 손절 (riskPerTradePct·하루 손실 그대로)
        const s = Math.min(+(+o.stopPct).toFixed(2), cap), k = wideK(s);
        sz.krw = Math.floor(sz.krw * k); sz.stopPct = s; sz.stop = px * (1 - s / 100); sz.wk = k; sz.maxLossKRW = Math.round(sz.krw * (s + roundTripPct(this.cfg)) / 100);
        if (sz.krw < 5000) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (📏 넓은 손절 −${s}% → 크기 ×${k} = ${sz.krw.toLocaleString()}원 < 최소 주문)`); return { no: '최소 주문' }; }
      }
      if (o.maxKRW > 0 && sz.krw > o.maxKRW) sz.krw = Math.floor(o.maxKRW);
      { // 📐 v228.111 호가 단위: 손절이 호가 3칸보다 좁으면 3칸으로 넓히고 크기를 줄여 손절까지 잃는 돈(원)은 그대로 (못 줄이면 안 삼) · 목표가 3칸 안 되면 안 삼
        const seen = +o.tick > 0 ? +o.tick : 0, w = tickWiden(px, sz.stopPct, seen);
        if (w.wid) {
          const k = (+sz.stopPct + roundTripPct(this.cfg)) / (w.stopPct + roundTripPct(this.cfg)), krw = Math.floor(sz.krw * k);
          if (ya && (krw < 5000 || w.stopPct > cap + 1e-9)) sf('tick'); /* 손절선은 안 넓힘 */ else {
          if (add || krw < 5000 || w.stopPct > cap + 1e-9) { const why = `tick: 손절 −${sz.stopPct}% < 호가 3칸 (넓히면 ${add ? '더 사기라 크기를 못 줄임' : krw < 5000 ? '최소 주문 밑' : '손실 한도 넘음'})`; this.log?.(`${tg} ${name}: 코드 매수 안 함 (${why})`); return { no: 'tick', why }; }
          sz.krw = krw; sz.stopPct = w.stopPct; sz.stop = px * (1 - w.stopPct / 100); sz.tw = 1; sz.maxLossKRW = Math.round(sz.krw * (sz.stopPct + roundTripPct(this.cfg)) / 100);
          }
        }
        const tn = tickNo(px, NaN, sz.targetPct, seen, { maxPct: Infinity }); if (tn && ya) sf('tick'); else if (tn) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (${tn})`); return { no: 'tick', why: tn }; }
      }
      if (yc?.L && yc.k > 0 && yc.k < 1) { const k1 = sz.krw; sz.krw = ycSize(sz.krw, yc.k); sz.maxLossKRW = Math.round(sz.krw * (+sz.stopPct + roundTripPct(this.cfg)) / 100); this.log?.(`${tg} ${name}: 🎯 유진 반박 ${yc.r.length}개 (${ycWhy(yc.r)}) → 크기 ×${yc.k} (${k1.toLocaleString()}원 → ${sz.krw.toLocaleString()}원)`); } // 🎯 v228.178 검토: 📏 넓은 손절·한 번 한도(maxKRW)·호가 칸 뒤 마지막 크기에 한 번 곱함 (앞에서 곱하면 maxKRW 가 되돌리거나 넓은 손절이 5,000원 밑으로 밀어 안 삼이 됨) · 다른 배수에 곱함 · 5,000원 아래로 안 줄임 · 아래 한도 그대로
      if (add) { // ➕ v228.62 크기 = min(평소 × 0.5, 처음 금액 × 0.5, 한 코인 한도 − 지금 금액) · 사기 직전 다시 수익 중인지 · 본전 보호선
        const az = this.daSizeFor(add, sz.krw, cash); if (az.no) { this.log?.(`${tg} ${name}: ${az.no}`); return { no: az.no }; }
        const pn = daProfitNo(add, px /* 사는 값 (데스크: 매수호가) */, roundTripPct(this.cfg)) || daBeNo(add, px, az.krw, this.cfg);
        if (pn) { this.log?.(`${tg} ${name}: ${daHead}: ${pn}`); return { no: `${daHead}: ${pn}` }; }
        addRoom = daRoom(add, px, roundTripPct(this.cfg)); // 🔧 v228.62 검사: 값 움직임 한도(0.3%) 안에서 평균 아래로 사지 않게
        if (!(addRoom > DA_ROOM_MIN)) { this.log?.(`${tg} ${name}: ${daHead}: 수익 여유 < 값 움직임 한도`); return { no: `${daHead}: 수익 여유 < 값 움직임 한도` }; }
        if (lp) { this.log?.(`${tg} ${name}: ${daHead}: 성적 쉼 중`); return { no: `${daHead}: 성적 쉼 중` }; } // 🔧 검사: 쉼 맛보기 중엔 더 안 삼
        sz.krw = az.krw; sz.maxLossKRW = Math.round(sz.krw * (sz.stopPct + roundTripPct(this.cfg)) / 100);
      }
      let szx = null; { // 🔧 점검 ① 마지막 한도: ×k(>1)·넓은 손절·호가 칸 뒤에도 한 코인 한도·한 번 손실·하루 손실·현금·한 코인 남은 자리 안 (손실 한도도 다시 셈)
        let room = Infinity; // ➕ 더 사기는 daSizeFor 가 이미 한 코인 한도 − 지금 금액으로 봄
        if (!add) { try { if (typeof this.lotRoom === 'function') { const r = this.lotRoom({ market: o.m, mode: this.cfg.mode, cost: 0 }); if (fin(r)) room = r; } } catch { room = Infinity; } }
        // 🔧 점검 검토: splitX = 📐 나눠 사기(반 먼저)면 2 → 나머지 반까지 합친 금액으로 한도를 봄 (나머지 반은 codeBuy 를 안 거침) · slAct = 실제 손절 % (📐 흔들림으로 넓힌 손절 · 크기 계산엔 원래 손절을 넘김)
        const sx = fin(+o.splitX) && +o.splitX > 1 ? Math.min(+o.splitX, 4) : 1, slA = Math.max(+sz.stopPct || 0, fin(+o.slAct) && +o.slAct > 0 ? +o.slAct : 0);
        const c = codeCap({ krw: sz.krw * sx, stopPct: slA }, { cfg: this.cfg, eq, cash: cash * sx, lossLeft, room }), k1 = sz.krw;
        sz.krw = !fin(+sz.krw) ? 0 : c.cut.length ? Math.min(Math.floor(sz.krw), Math.floor(c.krw / sx)) : Math.floor(sz.krw); // 숫자가 아니면 0 (→ 최소 주문)
        sz.maxLossKRW = Math.round(sz.krw * (slA + roundTripPct(this.cfg)) / 100);
        if (c.cut.length) this.log?.(`${tg} ${name}: 크기 ${k1.toLocaleString()}원 → ${sz.krw.toLocaleString()}원 (${c.cut.join('·')}${sx > 1 ? ' · 나머지 반 포함' : ''})`);
        const z = o.szx && typeof o.szx === 'object' ? o.szx : {};
        if (uz.up > 1 || c.cut.length || fin(+o.szB)) szx = { ...(fin(+o.szB) && +o.szB > 0 ? { b: +o.szB } : {}), ...(+o.upK > 1 ? { cb: +o.upK } : {}), ...(+z.gu > 1 ? { gu: +z.gu } : {}), ...(+z.mc > 1 ? { mc: +z.mc } : {}), ...(+z.lm > 1 ? { lm: Math.round(+z.lm * 1e3) / 1e3 } : {}), up: uz.up, ...(uz.k < 1 ? { uc: Math.round(uz.k * 1e4) / 1e4 } : {}), k: kU, ...(c.cut.length ? { cut: c.cut } : {}) };
      }
      const bw = !add && huntWeak(this, o.via, now), nz = bw || (!add && !!o.sm) /* 🚦 v228.258 */ || (!add && nightSmall(this.cfg, o.via, now)); // 🔥 v228.234 BTC 약할 때 하준 새 매수 6,000원 (안 막음)
      // 🌙 v228.231 유진 새벽 새 매수 6,000원 (한도·현금이 더 작으면 그만큼만 · 나눠 사기 나머지 반은 안 삼)
      if (nz && (sz.krw >= 5000 || (ya && o.sm && sz.krw > 0))) {
        let room = Infinity; try { if (typeof this.lotRoom === 'function') { const r = this.lotRoom({ market: o.m, mode: this.cfg.mode, cost: 0 }); if (fin(r)) room = r; } } catch { room = Infinity; }
        const slA = Math.max(+sz.stopPct || 0, +o.slAct > 0 ? +o.slAct : 0), k1 = sz.krw; sz.krw = codeCap({ krw: Math.max(NIGHT_KRW, +o.msK || 0), stopPct: slA }, { cfg: this.cfg, eq, cash, lossLeft, room }).krw; sz.maxLossKRW = Math.round(sz.krw * (slA + roundTripPct(this.cfg)) / 100);
        if (sz.krw !== k1) this.log?.(`${tg} ${name}: ${o.sm ? `🚦 ${ttKo(o.ai?.tt)}이라 막지 않고` : bw ? '🔥 BTC 약해서' : '🌙 새벽 0~3시라'} ${k1.toLocaleString()}원 → ${sz.krw.toLocaleString()}원`);
      }
      let mu = false; // 🔗 v228.263 신호가 겹쳤는데 평소 크기가 9,000·12,000원보다 작으면 거기까지 (한도 안 · 한 번에)
      if (!nz && !add && +o.msK > 0 && sz.krw >= 5000 && sz.krw * (+o.splitX > 1 ? +o.splitX : 1) < +o.msK) {
        let room = Infinity; try { const r = this.lotRoom?.({ market: o.m, mode: this.cfg.mode, cost: 0 }); if (fin(r)) room = r; } catch { room = Infinity; }
        const slA = Math.max(+sz.stopPct || 0, +o.slAct > 0 ? +o.slAct : 0), c = codeCap({ krw: +o.msK, stopPct: slA }, { cfg: this.cfg, eq, cash, lossLeft, room });
        if (c.krw > sz.krw) { sz.krw = c.krw; sz.maxLossKRW = c.maxLossKRW; mu = true; }
      }
      const nTk = x => ((nz || mu) && x?.tk ? { ...x, tk: { ...x.tk, adNo: 1 } } : x);
      if (sz.krw < 5000) return { no: '최소 주문' };
      if (fin(o.depth) && !(o.depth >= RE.depthK * sz.krw)) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (1~3호가 깊이 ${Math.round(o.depth).toLocaleString()}원 < 살 금액 × ${RE.depthK})`); return { no: '호가 깊이' }; } // 🔧 v203 검사: 사기 직전 깊이
      if (add && (!this.st.positions.includes(add) || this.st.positions.filter(p => p.market === o.m).length !== 1 || add.adding || this.addBlocked?.(add) || this.sspBusy?.has?.(add.id) || this.dcaBusy?.has?.(add.id))) return { no: `${daHead}: 그새 팔렸거나 다른 길이 더 사는 중` }; // ➕
      const lh = add ? '' : laneHeld(openOf(this), o.m, o.via, this.cfg.mode); // 🤝 v228.225 다른 갈래만 있으면 제 몫을 따로 삼
      if (lh?.no || (this.st.pending?.market === o.m && !codeLane(o.via)) || (strict && this.st.pending && !codeLane(o.via)) || this.buyN > 1 || this.fastIn || this.clIn || (this.apM?.m === o.m && Date.now() - this.apM.at < 180e3)) return { no: '그새 다른 길이 삼' }; // 🎯 v228.26 코드 길은 다른 코인 결재 대기면 그대로 · 회의가 이 코인을 사기 시작했으면 안 삼 · 🤝 v228.32 같은 코인 결재 대기도 코드 길은 삼
      { const ln = lastNoOf(this, o.m, 'codeIn', add || lh?.sib || null); if (ln) { this.log?.(`${tg} ${name}: 코드 매수 안 함 (주문 직전: ${ln})`); return { no: ln }; } } // 🔧 v209
      (this.dayNow?.() || this.st.day).trades += 1; if (strict) { const dk = dayKey(o.via); this.st.day[dk] = (this.st.day[dk] || 0) + 1; }
      if (this.autoOn) this.st.auto.bought += 1;
      counted = true;
      undo = onBuy?.(); // 🔧 v209 돌려받는 함수면 안 사졌을 때(nofill) 코인별 횟수를 되돌림
      this.save();
      if (!o.dup) this.breaker?.recordToolUse?.('FIRM', 'order', { market: o.m, side: 'bid' }); // 🔗 v228.263 dup: 같은 코인 60초 안 다른 신호
      const head = o.tag === 'listing' ? '🆕 신규 상장' : o.tag === 'reentry' ? '🔁 익절 뒤 재진입' : '';
      const ssp = scalp && !add ? this.sspPlanBuy?.({ lane: o.via || 'code', via: o.via || 'code', scalp: true, auto: true, maker: !!o.maker, krw: sz.krw, stopPct: sz.stopPct }) || null : null; // ✂ v226.26 스캘핑 나눠 사기 (🎯·📦·📢·🆕 은 안 함) · 실전이면 반만
      const lad = !add && o.lad && o.via === 'desk' && scalp && !ssp?.live ? this.ladPlanBuy?.(o.lad, sz.krw) || null : null; // 🪜 v228.45 유진 나눠 사기: 반은 지금 · 반은 조금 아래 (반이 최소 주문보다 작으면 null = 한 번에)
      const amt = (ssp?.live ? ssp.k1 : sz.krw).toLocaleString(), sx = this.sspSayKo?.(ssp) || ''; // 🔧 v226.26 고침 2: 🔥·⚡ 선행·🟢·⏳·🔁 말도 실제로 사는 금액 + ✂ 말 (먼저 말하고 반만 사지 않음)
      if (o.text) this.ui?.say?.(o.who || 'BLITZ', `${o.text} (${lad ? lad.k1.toLocaleString() : amt}원 · 손절 −${sz.stopPct}%)${sx}${lad ? ` · 🪜 반 먼저 (나머지 ${lad.rest.toLocaleString()}원은 조금 아래 지정가 60초)` : ''}`);
      else if (head) this.ui?.say?.('BLITZ', `${head} ${name}: 회의 없이 코드 확인 → 작게 삽니다 (${amt}원 · ×${o.sizeK ?? o.size ?? 0.5} · 손절 −${sz.stopPct}% · 목표 +${sz.targetPct}%)${sx}.`);
      else if (ssp?.live) this.ui?.say?.('BLITZ', `✂ ${name}: 나눠 사요 → 먼저 ${ssp.k1.toLocaleString()}원 · 20분 안에 −${ssp.d}%까지 눌렸다 버티면 나머지 ${ssp.rest.toLocaleString()}원`);
      if (add) { // ➕ v228.62 가진 보유에 더 삼 (posId: 결과를 모르면 💾 잔고 확인이 그 보유에 합침 · 사는 동안 손절이 나면 다 산 뒤 전부 팖)
        const mv = Math.floor((o.maxMove > 0 ? Math.min(+o.maxMove, addRoom) : addRoom) * 1000) / 1000; // 🔧 검사: 산 값이 평균 × (1 + 왕복 비용) 아래로 못 가게
        const mk = o.maker?.step ? { ...o.maker, step: { ...o.maker.step, down: Math.min(+o.maker.step.down > 0 ? +o.maker.step.down : mv, mv) } } : o.maker;
        const unMark = daMark(add, { px, krw: sz.krw, md: this.cfg.mode, now: Date.now() }); // 🔧 검사: 결과 모름 → 💾 잔고 확인이 합쳐도 1번·30분 한도 그대로
        add.adding = true; this.save();
        let f;
        try { f = await this.broker.buy(this.st, o.m, sz.krw, px, { posId: add.id, stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: true, name, via: 'desk', maxMove: mv, ...(mk ? { maker: mk } : {}), noUp: 1 }); }
        catch (e) { if (e?.nofill) { try { unMark(); } catch { /* 표시만 */ } } throw e; } // 안 사진 게 확실할 때만 되돌림
        finally { delete add.adding; this.save(); }
        noteFill(o.m, 'buy', o.last > 0 ? o.last : px, f);
        const a0 = add.entry, cur = this.daAfter(add, f, { stopPct: sz.stopPct, cap });
        if (!cur) { this.orphanBuy?.(add, f, sz.stopPct, sz.targetPct); this.save(); return { no: `${daHead}: 사는 사이 팔려 따로 기록` }; }
        this.prices[o.m] = f.avg; this.save();
        try { this.bsBuy?.(); } catch { /* 🌵 */ }
        this.ui?.fx?.('buy');
        this.ui?.popup?.({ kind: 'buy', tag: 'add', name, krw: f.cost, stopPct: +((1 - cur.stop / cur.entry) * 100).toFixed(2), targetPct: +((cur.target / cur.entry - 1) * 100).toFixed(2) });
        return { pos: cur, id: cur.id, krw: f.cost, add: { a0, a1: cur.entry } };
      }
      let xr = o.extra && typeof o.extra === 'object' ? o.extra : null; // 🔧 v222 결과를 모르는 매수를 맞출 때 다시 붙일 길 규칙 (함수면 주문 값으로 미리 계산)
      if (typeof o.extra === 'function') { try { xr = o.extra({ avg: px, cost: sz.krw, qty: sz.krw / px }, px * (1 - sz.stopPct / 100)) || null; } catch { xr = null; } }
      xr = nTk(xr);
      const f = await this.broker.buy(this.st, o.m, lad ? lad.k1 : ssp?.live ? ssp.k1 : sz.krw, px, { stopPct: sz.stopPct, targetPct: sz.targetPct, scalp: o.scalp !== false, name, via: o.via, ...(o.tag ? { tag: o.tag } : {}), ...(xr || o.su ? { x: { ...(xr || {}), ...(o.su ? { su: o.su } : {}) } } : {}), ...(o.maxMove > 0 ? { maxMove: o.maxMove } : {}), ...(o.maker ? { maker: o.maker } : {}), ...(o.noUp ? { noUp: 1 } : {}) }); // 🎯 v212 매수호가 20초 대기 (데스크) · 🗜 v226.29 고침 1: scalp:false 길(🗜)은 결과 모르던 매수도 스캘핑 아님으로 맞춤
      noteFill(o.m, 'buy', o.last > 0 ? o.last : px, f); // 🔬 v200 체결 기록 (예전 📏 포함) · ⚡ 빠른 돌파와 같은 기준 (직전 체결가)
      const stop = f.avg * (1 - sz.stopPct / 100), target = f.avg * (1 + sz.targetPct / 100), id = uid();
      const ex = nTk(typeof o.extra === 'function' ? o.extra(f, stop) : o.extra || {});
      let pos;
      if (scalp) { // 🔁🆕 v203: 스캘핑 보유 (같은 매도 규칙 · 🛟 본전 · 매도 방식 자동 선택)
        let meas = null; try { meas = J.fillMeas({ planPx: px, spM: fin(o.spM) ? o.spM : o.spread, ob: f.ob, avg: f.avg, stopPct: sz.stopPct }); if (o.meas && typeof o.meas === 'object') meas = { ...(meas || {}), ...o.meas }; } catch { meas = null; } // 📏 측정만 · 🛠 v228.106 spM: 측정에만 쓰는 호가 차이 (sp0 손절 칸과 안 섞임 · 📦 그리드) · meas: 길이 더 적는 측정 칸
        const style = o.via === 'desk' ? null : this.exitPickFor?.({ name }, null) || null; // 🎯 v222 데스크는 매도 방식 고르기 안 함 (증명한 계획 그대로)
        pos = { id, ...(meas ? { meas } : {}), beR: beTuneFor(this.cfg).r, ...bePlusPos(this.cfg, J.trades()), auto: true, scalp: true, market: o.m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: o.via, tag: o.tag, thesis: o.thesis || head, regime: null, sit: [], lessonIds: [], ...(o.su ? { su: o.su } : {}), ...(fin(o.spread) ? { sp0: +o.spread.toFixed(3) } : {}), ...styleFields(style), ...(style ? { xp: 1 } : {}), ...ex };
      } else pos = { id, auto: true, scalp: false, own: 1, market: o.m, name, qty: f.qty, entry: f.avg, cost: f.cost, stop, initStop: stop, target, openedAt: Date.now(), mode: this.cfg.mode, conf: null, probe: false, via: o.via, thesis: o.thesis || '', regime: null, sit: [], lessonIds: [], ...ex };
      if (szx) pos.szx = szx; // 🔧 점검: 크기 배수 내역 (길 기본 b · 겹침 cb · 유진 ⬆ gu · 메모 lm · 곱 up · 줄인 uc · 한도 cut)
      if (ssp && scalp) this.sspAttach?.(pos, ssp, f, sz.targetPct); // ✂ v226.26
      if (aiTag || (ya && o.sm)) pos.ai = { ...(pos.ai || {}), ...(aiTag || {}), ...(ya && o.sm ? { tt: o.ai?.tt, tag: TAG.yj } : {}) }; // 🚀 rp 쉼 맛보기 (lane)
      if (o.ms) pos.ai = { ...(pos.ai || {}), ms: o.ms }; // 🔗 multi_signal_2 · multi_signal_3
      if (yc) pos.ai = { ...(pos.ai || {}), yc: ycTag(yc) }; // 🎯 v228.178 유진 반박 점수 꼬리표 (이유·배수·실전 여부 → 채점)
      if (lad) this.ladAttach?.(pos, lad, f, sz.targetPct); // 🪜 v228.45 나머지 반은 데스크가 60초 동안 (손절선 그대로)
      if (lp) { try { AL.probeUse(o.via, '', now); } catch { /* 셈만 */ } }
      this.st.positions.push(pos);
      this.prices[o.m] = f.avg; this.save();
      try { this.bsBuy?.(); } catch { /* 🌵 가뭄 끝 */ }
      this.ui?.fx?.('buy');
      this.ui?.popup?.({ kind: 'buy', tag: o.via, name, krw: f.cost, stopPct: +((1 - stop / f.avg) * 100).toFixed(2), targetPct: +((target / f.avg - 1) * 100).toFixed(2) });
      return { pos, id, krw: f.cost };
    }); } catch (err) {
      if (err?.nofill && counted) { if (strict) { const dk = dayKey(o.via); this.st.day[dk] = Math.max(0, (this.st.day[dk] || 0) - 1); } if (this.autoOn && this.st.auto.bought > 0) this.st.auto.bought -= 1; if (typeof undo === 'function') { try { undo(); } catch { /* 횟수만 */ } } this.tradeBack?.(); } // 🔧 v199·v209 안 사졌으면 횟수 돌려줌
      if (err?.makerMiss) { this.log?.(`${tg} ${name}: ${err.message}`); return { no: err.message, miss: true }; } // 🎯 v212 매수호가 20초 대기에 안 사짐 (실패 아님 · 횟수는 위 nofill 이 돌려줌)
      if (err?.bookSkip) { this.save?.(); this.log?.(`${tg} ${name}: ${err.message}`); return { no: err.message }; } // 📖 v200 넓은 호가로 안 삼 (실패 아님 · 횟수는 위 nofill 이 돌려줌)
      this.ui?.say?.('GUARD', `${tg} ${name} 코드 매수 실패: ${this.fail ? this.fail(err).message : err.message}`); return { no: err.message };
    }
    finally { this.codeIn = null; }
  },
};
