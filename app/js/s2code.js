// 🟢 v211 매매법 17개 → 📐 코드 매수 길로도 바로 (회의 길과 같이 · AI 0원)
//  v210: 17개 공부 자리는 회의 길에서만 바로 실전 → v211: 📐 코드 매수(codelane.js)가 본 자리가 매매법 17개면 회의 없이도 삼
//   · 규칙은 회의 길(s2live.js)과 같음: 자리마다 첫 20번 ×0.5 (기본 id · 저장된 거래로 셈) · 1년 시험이 확실히 손해(줄인 평균 + 표준오차 < 0 · 30번↑)일 때만 뺌
//     · 자리마다 최근 15번 합계 < 0 → 3일 쉼 · 🧪 운 거르기는 앞학습·뒤시험이 확실히 안 됨(fail)일 때만 회의 길로 내림 (표본 부족은 그대로)
//   · 풀린 것은 '📐 성적 믿음 · 기대 ≥ 문턱 · 🎚 확신도' 셋뿐 · 나머지는 엄한 코드 매수 길(codebuy.js codeStrict) 그대로:
//     block(브레이커·하루 손실·보유 수·하루 횟수) · 회의 중·결재 대기 · 매수 잠금 · 📖 호가 관문 · 🧱 벽 관문 · 손절 상한 1.2% · 호가 차이 · 1~3호가 깊이
//     · 주문 직전 lastNoOf · 오토 모드 매수 횟수 · 늦은 추격(본 가격 ±0.3%) · 🧨 진짜 하락 · 큰 악재 · 📏 호가÷손절 · 🧭 매수 유형 쉼 · 1시간 6번 · 같은 코인 60분
//   · 하루 S2C.day 번 · 동시 S2C.open 개 (🔁·🆕 몫과 따로)
//  회의 점수: 매매법 자리가 맞았고 그 매매법 자기 실전 성적이 10번↑ · 합계 ≥ 0 이면 작은 가점 (+S2C.bonus) · 아니면 0
import { s2Gate, s2Bad, isS2, S2B } from './s2live.js';
export { s2Own, s2MeetBonus } from './s2live.js';
import { rbItem } from './robust.js';
import { suState, SU_KO, suCapOf } from './setups.js';
import { clBad, clRate, clBuys, CL } from './codelane.js';
import { bookImbalance } from './ta.js';
import { laneWarn } from './market.js'; // 🩹 v226.15
import { roundTripPct } from './risk.js';
import { spreadMaxOf } from './upgate.js';
import { sprGate, SPR } from './entry.js';
import { depthOf } from './thincoin.js';
import * as J from './journal.js';
import * as S from './store.js';
import { rbPromo } from './randbase.js'; // 🎲 v228.45
import { S2_VIA, S2_DAY, S2_OPEN } from './codebuy.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const S2C = Object.freeze({ via: S2_VIA, day: S2_DAY, open: S2_OPEN, bonus: S2B.bonus, bonusN: S2B.n, size: 1 });
try { J.ENTRY_LABEL.s2code = '🟢 매매법 코드 매수'; } catch { /* 이름표 */ }
const baseOf = id => String(id ?? '').split('@')[0];
const mdOf = m => (m === 'live' ? 'live' : m === 'hand' ? 'hand' : 'dry');
// 🧪 앞학습·뒤시험이 확실히 안 됨(fail · 그 판정의 앞학습·뒤시험 자체가 ✗)일 때만 회의 길로 내림
export function s2Demoted(id) {
  try { const x = rbItem(`su:${baseOf(id)}`); return x?.st === 'fail' && !(x.wf?.oos > 0) ? `🧪 앞학습·뒤시험 ✗ (${String(x.why || '').slice(0, 40)})` : ''; } catch { return ''; }
}
// 🔧 v211 검사: 길 단위 크기 점진 (📐 clSizeK 처럼) · 이 길(s2code)로 산 거래(지금 모드 · 수동 정리 뺌) 20번↑ · 합계 ≥ 0 → ×1 · 아니면 ×0.5
//  (매매법별 첫 20번 ×0.5 는 회의 길 거래로도 차니, 새 길은 따로 첫 거래부터 작게)
export function s2cSizeK(trades = [], mode = 'dry') {
  const xs = (trades || []).filter(x => x?.via === S2C.via && !x.gone && mdOf(x.mode) === mdOf(mode === 'live' ? 'live' : 'dry') && fin(x.pct));
  return { k: rbPromo(S2C.via, xs.length >= CL.warmN && xs.reduce((a, x) => a + x.pct, 0) >= 0, mode) ? 1 : CL.size0, n: xs.length }; // 🎲 v228.45
}
// 📋 현황판 한 줄
export function s2cBoard(cfg = {}, trades = [], now = Date.now()) {
  const day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), log = (() => { try { const l = S.load(CL.key, []); return Array.isArray(l) ? l : []; } catch { return []; } })();
  const t = log.filter(e => e.s2c && day(e.at) === day(now)), mine = (trades || []).filter(x => x?.via === S2C.via && mdOf(x.mode) === mdOf(cfg.mode) && !x.gone);
  const sum = r3(mine.reduce((s, x) => s + (fin(x.pct) ? x.pct : 0), 0));
  return `🟢 매매법 17개 📐 코드 매수 길: ${cfg.codeLane === 'off' ? '꺼짐 (설정)' : `실전 (자리마다 첫 20번 ×0.5 · 이 길 ${CL.warmN}번 전·합계 − 면 ×${CL.size0}: 지금 ×${s2cSizeK(trades, cfg.mode).k})`} · 오늘 본 자리 ${t.length} → 매수 ${t.filter(e => e.buy).length} · 이 길 거래 ${mine.length}번 합계 ${sum > 0 ? '+' : ''}${sum}% · 하루 ${S2C.day}번 · 회의 가점 +${S2C.bonus} (자기 기록 ${S2C.bonusN}번↑ · 합계 ≥ 0)`;
}

export const methods = {
  // 📐 clTry 가 부름: 기본 검사(🧨·손절 멂·손절 상한)는 통과한 매매법 자리 c → 엄한 codeBuy 길로
  async s2cTry(c, ph = this.ph(), now = Date.now(), note0 = null) {
    const m = c.m, s = c.s, name = this.names?.[m] || m.slice(4), id = baseOf(s.id);
    const note = (why, extra = {}) => { try { this.clNote?.({ at: now, m, id: s.id, ev: s.ev, why, s2c: 1, ...extra }); } catch { /* 기록만 */ } return null; };
    if (!isS2(id)) return note('🟢 매매법 아님');
    let bad0 = false; try { bad0 = s2Bad(suState(), id).bad; } catch { bad0 = false; }
    if (bad0) return note('⛔ 1년 시험 손해라 뺌');
    const dm = s2Demoted(id); if (dm) return note(dm);
    const no = this.clNo?.(m, now, ph); if (no) return note(no);
    if ((this.st.day?.s2 || 0) >= S2C.day) return note(`오늘 🟢 매매법 코드 매수 ${S2C.day}번을 다 씀`);
    if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === S2C.via).length >= S2C.open) return note(`🟢 매매법 코드 매수 보유는 ${S2C.open}개까지`);
    { const r = clRate(clBuys(), m, now); if (r) return note(r); }
    let g = null; try { g = s2Gate(id, J.trades(), this.cfg.mode, now); } catch { g = null; }
    if (g?.rest) return note('😴 새 매매법 쉼');
    const px0 = this.fastPx?.(m, now) || null;
    if (fin(px0) && fin(c.px) && c.px > 0 && Math.abs(px0 / c.px - 1) * 100 > CL.pxDrift) return note('본 가격에서 벌써 움직임');
    let bad = clBad(m, name, S.load('newsCache', null), S.load('newsLog', null) || [], now);
    if (!bad && this.api?.warnings) bad = await laneWarn(this.api, m); // 🩹 v226.15 유의 기억 갱신 · 투자유의도 // 🔧 v222 못 읽으면 안 삼
    if (bad) return note(`🚫 ${bad}`);
    const rt = roundTripPct(this.cfg), ob = await this.api.orderbook([m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0];
    const sp = bookImbalance(ob?.[0])?.spreadPct, ask = +u?.ask_price, spMax = spreadMaxOf(undefined, rt, 'breakout').max;
    if (!fin(sp)) return note('호가 모름');
    if (fin(spMax) && sp > spMax) return note(`호가 차이 ${sp.toFixed(2)}% > ${spMax}%`);
    if (!(ask > 0) || !(c.px > 0)) return note('호가 모름');
    if (Math.abs(ask / c.px - 1) * 100 > CL.pxDrift) return note('본 가격에서 벌써 움직임');
    if (!(s.stopPct > 0) || s.stopPct > suCapOf(this.cfg) + 1e-9) return note(`🛑 손절 −${s.stopPct}% > 한도 ${suCapOf(this.cfg)}%`);
    const sg = sprGate(this.cfg, now), rr = sp / s.stopPct;
    if (sg.on && rr > SPR.min && rr > sg.cut) return note('📏 호가÷손절');
    let row = null, wk = { k: CL.size0, n: 0 };
    try { wk = s2cSizeK(J.trades(), this.cfg.mode); } catch { wk = { k: CL.size0, n: 0 }; } // 🔧 v211 검사: 이 길 워밍업 (못 읽으면 작게)
    const r = await this.codeBuy({ m, name, px: ask, last: px0 || c.px, depth: depthOf(ob?.[0]), stopPct: s.stopPct, targetPct: s.targetPct, sizeK: S2C.size * wk.k, via: S2C.via, tag: '🟢', who: 'SIM', su: s.id, spread: sp, scalp: true, maxMove: CL.pxDrift, /* 🔧 v222 기다린 뒤에도 ±0.3% */
      text: `🟢 매매법 코드 매수: ${name} ${SU_KO[id] || id} · 회의 없이 엄한 코드 길로 삽니다${g?.half ? ` (첫 20번 ${g.n}/20 · ×0.5)` : ''}${wk.k < 1 ? ` (이 길 ${wk.n}/${CL.warmN}번 · ×${wk.k})` : ''}`,
      thesis: `🟢 매매법 코드 매수: ${SU_KO[id] || id}${fin(s.ev) ? ` 기대 ${s.ev > 0 ? '+' : ''}${s.ev}%` : ' (1년 시험 손해 아님)'} · 호가 ${sp.toFixed(2)}%`,
      extra: (f, stop) => this.suExitFields?.({ scalp: true }, f.avg, stop) || {} }, now,
    () => { row = { at: now, m, id: s.id, ev: s.ev, why: '', buy: 1, s2c: 1 }; try { this.clNote?.(row); } catch { /* 기록만 */ } return () => { if (row) { try { this.clUnbuy?.(row); } catch { /* 기록만 */ } } }; }); // 하루 횟수(st.day.s2)는 codeBuy 가 셈·되돌림
    if (!r?.pos) return note(`안 삼 (${r?.no || '?'})`);
    return { id: r.id, krw: r.krw };
  },
};
