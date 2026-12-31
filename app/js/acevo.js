// 👔 v228.34 승우 거절권만 (대표님: "확실하게 사든지") · 코드 · AI 0원
//  토론 → 📝 다인 계획 → 🛡 리스크 위원회(기각 없음 · 코드 바닥 통과)까지 온 후보는 매수가 기본
//  승우는 risk_codes(데이터로 확인된 위험) + risk_evidence(숫자 근거)가 있을 때만 기각할 수 있음
//   · 코드 없는 기각 · 숫자 없는 근거 · (AV.lowConf) 매수 기준 아래 확신의 승인 → ×0.5 매수 (확신 = 매수 기준 · 눈금 학습 안 씀 noCal · 태그 av)
//   · 수정승인(크기·손절·목표 조이기)은 그대로 · 승우 답을 못 읽음 → 기각 그대로 (안전 쪽)
//  하루 dayCap 번까지 · 뒤의 안전장치(손실 브레이커 · 보유 한도 · 하루 거래 · 킬 스위치 · 같은 코인 잠금 · 코드 관문 · 다인 거부권 · 손실 한도 · 예산)는 모두 그대로
//  ↩ 자동 되돌리기: 이 규칙으로만 산 거래 최근 n(15)번 손익 합 < 0 → offDays(3)일 쉼 (승우 한 줄로 한 번 말함 · 📋 한 줄) → 3일 뒤 다시 켜고 그 뒤 거래만 셈
//  ⚙ aceVeto 'off' → 예전처럼 승우 기각이 최종 · 대기 작전 결재(1995)에는 안 씀
import { load, save } from './store.js';

export const AV = Object.freeze({ size: 0.5, dayCap: 8, n: 15, offDays: 3, evRe: /\d/, evMin: 6, lowConf: true, keep: 100, st: 'acevoSt', log: 'acevoLog' });
const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const avDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const avMode = cfg => (cfg?.aceVeto === 'off' ? 'off' : 'auto');
export const avState = () => { try { const s = load(AV.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const avLog = () => { try { const a = load(AV.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
export const avToday = (now = Date.now(), st = avState()) => (st.d === avDay(now) ? +st.n || 0 : 0);
export const avOff = (now = Date.now(), st = avState()) => fin(st.offUntil) && now < st.offUntil;

// 승우 답이 '구체적 위험'으로 기각했나 (코드 + 숫자 근거)
export function avConcrete(a, keys) {
  const codes = [...new Set((Array.isArray(a?.risk_codes) ? a.risk_codes : []).filter(k => !keys || keys.includes(k)))];
  const ev = String(a?.risk_evidence || '').trim();
  return codes.length > 0 && ev.length >= AV.evMin && AV.evRe.test(ev);
}
// 바꿀 후보인가: 'reject'(근거 없음) · 'low'(기준 아래 승인) · '' (그대로)
//  🔧 검토 고침: 'low' 는 🧪 맛보기가 쉬는 중(bar.po · 그 폭의 승인은 관망 + 👻 유령 기록)이거나 📏 이유에 숫자가 없어 확신을 깎았으면(cut) 안 씀
//   → 쉬는 맛보기 길을 다시 열지 않고 · 숫자 근거 없는 승인을 기준 확신으로 사지 않음
export function avKind(a, av, bar, keys, { cut = false } = {}) {
  if (!a || !av || av.unread) return '';
  if (av.verdict === 'reject') return avConcrete(a, keys) ? '' : 'reject';
  if (AV.lowConf && !cut && !bar?.po && a.decision === 'BUY' && bar && fin(+a.confidence) && +a.confidence < bar.min) return 'low';
  return '';
}
// 지금 쓸 수 있나 (안 되면 이유)
export function avBlock(cfg, now = Date.now(), st = avState()) {
  if (avMode(cfg) === 'off') return 'off';
  if (avOff(now, st)) return 'rest';
  if (avToday(now, st) >= AV.dayCap) return 'cap';
  return '';
}
export function avTake(now = Date.now()) { const st = avState(), d = avDay(now); save(AV.st, { ...st, d, n: (st.d === d ? +st.n || 0 : 0) + 1 }); }
// 산 것만 기록 (엔진 propose 가 'buy'·'probe' 로 끝났을 때) · mno 로 거래와 이음
export function avMark(res, now = Date.now()) {
  if (!res?.market) return;
  const a = avLog(); a.push({ at: now, m: res.market, ...(Number.isInteger(res.mno) ? { mno: res.mno } : {}) }); save(AV.log, a.slice(-AV.keep));
}
// 이 규칙으로 산 거래 (닫힌 것 · from 뒤) 최근 n 번
export function avRecent(trades = [], log = avLog(), { from = 0, n = AV.n } = {}) {
  const keys = new Set(log.filter(x => x.at >= (from || 0) && Number.isInteger(x.mno)).map(x => `${x.mno}|${x.m}`));
  const T = (trades || []).filter(t => t && fin(t.pnl) && Number.isInteger(t.mno) && keys.has(`${t.mno}|${t.market}`) && !(Date.parse(t.at) < (from || 0)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  const sum = Math.round(T.reduce((s, t) => s + t.pnl, 0));
  return { n: T.length, sum, off: T.length >= n && sum < 0 };
}
// ↩ 점검: 쉬게 했으면 { say } 한 번
export function avTick(cfg, trades, now = Date.now()) {
  if (avMode(cfg) === 'off') return null;
  const st = avState(); if (avOff(now, st)) return null;
  let r; try { r = avRecent(typeof trades === 'function' ? trades() : trades, avLog(), { from: st.onAt || 0 }); } catch { r = null; }
  if (!r?.off) return null;
  const until = now + AV.offDays * 86400e3;
  save(AV.st, { ...st, offUntil: until, onAt: until, offAt: now, sum: r.sum });
  return { until, r, say: `👔 승우 거절권만: 이 규칙으로 산 최근 ${AV.n}번 합계 −${Math.abs(r.sum).toLocaleString()}원이라 ${AV.offDays}일 쉬어요 (그동안 승우 기각이 최종)` };
}
export const avSay = kind => (kind === 'low'
  ? '⚖ 승인했지만 확신이 기준 아래 · 위원회 통과 후보라 ×0.5 매수 (승우 거절권만)'
  : '⚖ 구체적 위험 코드·숫자 근거 없는 기각 → 위원회 통과 후보라 ×0.5 매수 (승우 거절권만)');

// 📋 장치 현황판 한 줄
export function avLine(cfg, trades = [], now = Date.now()) {
  if (avMode(cfg) === 'off') return '👔 승우 거절권만: ⚙ 끔 (승우 기각이 최종)';
  const st = avState(); let r = null; try { r = avRecent(trades, avLog(), { from: st.onAt || 0 }); } catch { r = null; }
  const rest = avOff(now, st) ? ` · ↩ ${AV.n}번 손해라 쉬는 중 ~${new Date(st.offUntil + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : '';
  return `👔 승우 거절권만: 오늘 ${avToday(now, st)}/${AV.dayCap} · 최근 ${r?.n || 0}번 합 ${r?.n ? `${r.sum >= 0 ? '+' : '−'}₩${Math.abs(r.sum).toLocaleString()}` : '—'}${rest} · 근거 없는 기각은 ×${AV.size} 매수 · ${AV.n}번 합 < 0 이면 ${AV.offDays}일 쉼`;
}
export const avHtml = (cfg, trades, now = Date.now()) => { try { return `<p class="note acevo">${esc(avLine(cfg, trades, now))}</p>`; } catch { return ''; } };
