// 🛡 v228.199 리스크팀 기각 줄이기 (대표님: "리스크팀의 기각을 좀 줄여줘") · 코드 · AI 0원
//  서진(위원회 결론)이 기각했어도 아래가 모두 맞으면 기각 대신 '조건부 승인 · 크기 ×0.5 까지' 로 승우에게 넘김 (마지막 결정은 승우)
//   ① 태오(공격형)는 반대하지 않음  ② 반대 이유가 타이밍 위험뿐 (매도 쏠림 · 고점 추격 · 바로 위 저항 · 하락 추세)
//   ③ 민호의 안전 반대(유동성·뉴스·손절 폭) 없음  ④ 🧱 코드 바닥 통과  ⑤ 서진이 AI 로 제대로 답함 (시간 초과·오류 기각은 그대로)
//  그대로 막음: 유의 공지 · 얇은 호가 · 거래대금 없음 · BTC 급락 · 데이터 충돌 · 셋 다(또는 태오도) 반대 · 코드 바닥 · 대기 작전 결재
//  하루 8번까지 · 이 규칙으로 산 최근 15번 손익 합 < 0 → 3일 쉼 (그동안 예전처럼 기각) · 손실 한도·비상 정지·보유 수·크기 한도는 안 건드림
//  ⚙ riskEase 'auto'(기본) | 'off' 예전처럼 기각
import { load, save } from './store.js';
export const RE = Object.freeze({ st: 'riskEaseSt', size: 0.5, dayCap: 8, n: 15, offDays: 3, keep: 60, soft: Object.freeze(['sell_pressure', 'chasing_top', 'resistance', 'downtrend']) });
const day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), fin = Number.isFinite;
export const reMode = cfg => (cfg?.riskEase === 'off' ? 'off' : 'auto');
export function reState() { let s = null; try { s = load(RE.st, null); } catch { s = null; } s = s && typeof s === 'object' ? s : {}; return { ...s, log: Array.isArray(s.log) ? s.log.filter(x => x && x.m && fin(+x.at)) : [] }; }
export const reToday = (now = Date.now(), s = reState()) => (s.d === day(now) ? +s.n || 0 : 0);
export const reResting = (now = Date.now(), s = reState()) => fin(s.offUntil) && now < s.offUntil;
export function reBlock(cfg, now = Date.now(), s = reState()) { return reMode(cfg) === 'off' ? 'off' : reResting(now, s) ? 'rest' : reToday(now, s) >= RE.dayCap ? 'cap' : ''; }
// 넘겨도 되는 기각인가 (views = { AGGR, CONS, NEUT, hk })
export function reCan(views) {
  const hk = views?.hk; if (!hk || hk.verdict !== 'reject' || hk.floor || hk.hard) return false;
  if (views.NEUT?.haiku?.verdict !== 'reject' || !hk.rejects?.length || hk.rejects.includes('AGGR') || !views.AGGR) return false;
  return hk.rejects.every(k => { const c = views[k]?.risk_codes; return Array.isArray(c) && c.length > 0 && c.every(x => RE.soft.includes(x)); });
}
// 기각 → 조건부 승인 (hk 를 고침 · 크기는 줄이기만 · 손절·목표 그대로)
export function reApply(cfg, views, now = Date.now()) {
  try {
    if (!reCan(views) || reBlock(cfg, now)) return null;
    const s = reState(), d = day(now), hk = views.hk, sz = +views.NEUT.haiku.size > 0 ? Math.min(RE.size, +views.NEUT.haiku.size) : RE.size;
    save(RE.st, { ...s, d, n: reToday(now, s) + 1 });
    Object.assign(hk, { verdict: 'modify', size: Math.max(0.25, sz), changed: [...(hk.changed || []), '타이밍 위험뿐 → 크기 줄임'], eased: 1 });
    return { size: hk.size };
  } catch { return null; }
}
// ↩ 이 규칙으로 산 닫힌 거래
export function reRecent(trades = [], s = reState()) {
  const from = +s.onAt || 0, keys = new Set(s.log.filter(x => x.at >= from && Number.isInteger(x.mno)).map(x => `${x.mno}|${x.m}`));
  const T = (trades || []).filter(t => t && fin(t.pnl) && Number.isInteger(t.mno) && keys.has(`${t.mno}|${t.market}`)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-RE.n);
  const sum = Math.round(T.reduce((a, t) => a + t.pnl, 0)); return { n: T.length, sum, off: T.length >= RE.n && sum < 0 };
}
export function reTick(cfg, trades, now = Date.now()) {
  const s = reState(); if (reMode(cfg) === 'off' || reResting(now, s)) return null;
  const r = reRecent(trades, s); if (!r.off) return null;
  const until = now + RE.offDays * 864e5; save(RE.st, { ...s, offUntil: until, onAt: until });
  return `🛡 리스크팀 기각 줄이기: 이걸로 산 최근 ${RE.n}번 합계 −${Math.abs(r.sum).toLocaleString('ko-KR')}원이라 ${RE.offDays}일 쉬어요 (그동안 예전처럼 기각)`;
}
export function reMark(res, now = Date.now()) { if (!res?.market || !Number.isInteger(res.mno)) return; const s = reState(); save(RE.st, { ...s, log: [...s.log, { at: now, m: res.market, mno: res.mno }].slice(-RE.keep) }); }
// 엔진에 붙이기: 회의 앞에 점검 · 산 것 기록
export function reInstall(eng, { trades = () => [], on = () => true } = {}) {
  if (!eng || eng.__reIn) return; eng.__reIn = 1;
  const m0 = eng.meetCtx, p0 = eng.propose;
  if (typeof m0 === 'function') eng.meetCtx = function (...a) { try { if (on()) { const t = reTick(this.cfg, trades()); if (t) this.ui?.say?.('GUARD', t); } } catch { /* 점검만 */ } return m0.apply(this, a); };
  if (typeof p0 === 'function') eng.propose = Object.assign(async function (res, ...a) { const o = await p0.call(this, res, ...a); try { if (res?.riskEased && (o === 'buy' || o === 'probe')) reMark(res); } catch { /* 기록만 */ } return o; }, p0);
}
export function reLine(cfg, trades = [], now = Date.now()) {
  if (reMode(cfg) === 'off') return '⚙ 끔 (예전처럼 기각)';
  const s = reState(), r = reRecent(trades, s);
  return `오늘 ${reToday(now, s)}/${RE.dayCap}번 넘김 · 산 것 최근 ${r.n}번 합 ${r.n ? `${r.sum >= 0 ? '+' : '−'}${Math.abs(r.sum).toLocaleString('ko-KR')}원` : '—'}${reResting(now, s) ? ' · ↩ 쉬는 중' : ''}`;
}
