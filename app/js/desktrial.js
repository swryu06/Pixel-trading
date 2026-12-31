// 🟡 유진 시험 매수 (코드 · AI 0원): 🟢 실전이 아닌 코인(데스크 전체 🧪 ⛔ 등으로 그림자만)이라도
//  그 코인 기록이 확실한 손해가 아니고 · 고르기와 같은 줄인 점수(그 코인 증거를 데스크 풀 평균 쪽으로 k=20 줄인 값 · 비용 뺀 %) > 0 이면
//  원래 규칙 신호만 크기 ×0.5 로 실전 ('🟡 시험' · pos.dk.trial = 1 · 일지 trade.dk.trial = 1)
//  · 데스크 전체 하루 6번까지 · 손해 코인(그 코인 30분 묶음 15개↑ · t ≤ −1 · 또는 줄인 점수 < 0 · ⛔ 뺀 코인)은 그림자 그대로
//  · 🟢 실전 코인은 하나도 안 바뀜 (첫 20번 ×0.5 등 그대로) · 손절·하루 손실·브레이커·잠금·관문·쉼·보유 수 그대로 (같은 deskTry → codeBuy 길)
//  자동 되돌리기 (⚙ deskTrial 'auto' 기본): 최근 실전 시험 15번 손익 합(원) < 0 → 시험 3일 끔 (채팅 한 번 · 작동 불빛 · 📋 장치 현황판) → 3일 뒤 그 뒤 거래부터 다시 셈
//  ⚙ 'off' 끔 (예전처럼 그림자만)
import { statA, aggSum } from './robust.js';

const fin = Number.isFinite;
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export const TRL = Object.freeze({ half: 0.5, day: 6, n: 15, failN: 15, failT: -1, restMs: 3 * 86400e3, tickMs: 30e3 });
export const TRIAL_MODES = Object.freeze(['auto', 'off']);
export const deskTrialOf = cfg => (TRIAL_MODES.includes(cfg?.deskTrial) ? cfg.deskTrial : 'auto');
export const trialSizeK = (dsz = 1) => +(TRL.half * (dsz > 0 && dsz < 1 ? dsz : 1)).toFixed(3);

// 코인 자격: own = 그 코인 30분 묶음 통계 { n, m, t } (coinProof 와 같은 줄) · sh = deskShrink 결과 { s } · banned = ⛔ 이유
//  → { ok, why }
export function trialElig({ own = null, sh = null, banned = '' } = {}) {
  if (banned) return { ok: false, why: `⛔ ${String(banned).replace(/^⛔\s*/, '')}` };
  const n = +own?.n || 0, t = own?.t;
  if (n >= TRL.failN && fin(t) && t <= TRL.failT) return { ok: false, why: `기록 ${n}묶음 t ${(+t).toFixed(2)} (손해 쪽)` };
  if (!fin(sh?.s)) return { ok: false, why: '줄인 점수 모름' };
  if (!(sh.s > 0)) return { ok: false, why: `줄인 점수 ${sh.s}% ≤ 0` };
  return { ok: true, why: `🟡 시험 · 줄인 점수 +${sh.s}%${n ? ` · 기록 ${n}묶음` : ''}` };
}
// 30분 묶음 통계 (clusters: deskClusters 결과)
export const ownStat = (clusters = []) => statA(aggSum(clusters.map(c => [1, c.net, c.net * c.net])));

// 최근 실전 시험 거래 (닫힘 · 이 모드 · from 뒤) 15번 손익 합(원)
export function trialRecent(trades = [], { mode = null, from = 0, n = TRL.n } = {}) {
  const T = trades.filter(t => t?.via === 'desk' && t.dk?.trial && !t.hot && !t.gone && fin(t.pnl) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  const sum = Math.round(T.reduce((a, t) => a + t.pnl, 0));
  return { n: T.length, sum, off: T.length >= n && sum < 0 };
}
export const trialOffSay = sum => `🎯 유진 🟡 시험 매수 최근 ${TRL.n}번 합계 −${Math.abs(Math.round(sum)).toLocaleString()}원이라 3일 쉽니다 (🟢 실전 코인은 그대로)`;
export const trialBackSay = () => '🎯 유진 🟡 시험 매수 3일 쉼 끝 · 다시 시험합니다 (크기 ×0.5 · 하루 6번)';

// 저장 상태(ds.trial) 갱신 · { live, ch, say, why, off }
export function trialTick(ds = {}, cfg = {}, trades = [], now = Date.now()) {
  const md = deskTrialOf(cfg), T = (ds.trial ||= {}); let ch = false, say = '';
  if (T.off && now >= (+T.off.until || 0)) { T.was = T.off; delete T.off; T.from = now; ch = true; if (md === 'auto') say = trialBackSay(); /* 🟡 고침: ⚙ 끔이면 '다시 시험' 안 말함 */ }
  if (md === 'auto' && !T.off) {
    const r = trialRecent(trades, { mode: cfg?.mode || null, from: T.from || 0 });
    if (r.off) { T.off = { at: now, until: now + TRL.restMs, sum: r.sum, n: r.n }; ch = true; say = trialOffSay(r.sum); }
  }
  const live = md === 'auto' && !T.off;
  return { live, ch, say, md, off: T.off || null, why: live ? '' : md === 'off' ? '⚙ 시험 매수 끔' : `🟡 시험 최근 ${TRL.n}번 합계 ${(T.off?.sum ?? 0).toLocaleString()}원 → ${kstDay(T.off?.until || now).slice(5)} 까지 쉼` };
}
// 오늘 시험 매수 몇 번 (ds.days[오늘].tbuy) · 6번 다 썼으면 이유
export const trialDayN = (ds = {}, now = Date.now()) => +(ds?.days?.[kstDay(now)]?.tbuy || 0);
export const trialCapNo = (ds = {}, now = Date.now()) => (trialDayN(ds, now) >= TRL.day ? `오늘 🟡 시험 매수 ${TRL.day}번 다 씀` : '');
export const trialSay = (name, why = '') => `🎯 ${name}: ${why} → 🟡 시험 매수 (×${TRL.half} · 아직 증명 전 코인)`;
