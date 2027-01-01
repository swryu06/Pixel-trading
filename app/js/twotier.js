// 🚦 v228.258 거절 2단계 (대표님 결정 · 실전 · 코드 · AI 0원) ⚙ twoTier 'on' | 'off'(예전 거절)
//  [절대 차단] 0원 — 서진 한 곳에서만: 큰 악재 · 호가 차이 0.25%↑ · 0.5% 안 3배↑ 매도벽 · 위 3칸 매수 잔량 < 내 주문 2배 (meetcode.js decide_risk_verdict)
//  [6,000원 통과] 회의: 추격 매수 · 헌재 0점 · 찬성 모자람 · 재윤·하준 1표나 성적 감점으로 점수 미달 · 보유 코인과 흐름 겹침 (민호 반대·동헌 신호 2개는 예전부터 6,000원)
//                 유진: 급등 추격 · 매수 체결 55% 아래·모름 · 1시간 거래대금 40위 밖 · 호가 차이 0.15~0.25% · 그 기술의 성적 나쁜 시간
//  그대로: 가진 코인 · 손절 뒤 쉼(연속 손실 쉼 포함) · 꺼 둔 신호 · 보유 수·하루 횟수·주문 한도·하루 손실 한도·비상 정지·손절선·목표/손절 계산 · 하준 급등 사냥
//  📒 새로 늘어난 거래만 ai.tt(이유)로 따로 적음 → 끝난 거래 20건부터 10건마다 봄 · 1만원당 평균이 +1.4원(대표님 기준)보다 낮으면 텔레그램 (자동으로 안 끔)
import { load, save, roWatch } from './store.js';
import { tgRisk } from './notify.js';

export const TT = Object.freeze({ key: 'twoTierSt', krw: 6000, n: 20, again: 10, base: 1.4, spMax: 0.25 });
export const TT_KO = Object.freeze({ hot: '추격 매수', levi: '헌재 0점', score: '감점으로 점수 미달', cheer: '찬성 모자람', same: '보유 코인과 흐름 겹침', surge: '급등 추격', flow: '매수 체결 55% 아래', unk: '체결 모름', top: '거래대금 40위 밖', spread: '호가 차이 0.15%↑', hour: '성적 나쁜 시간' });
const fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), sg = v => `${v > 0 ? '+' : ''}${v}`, r2 = v => Math.round(v * 100) / 100;
export const ttKo = s => String(s || '').split(',').filter(Boolean).map(k => TT_KO[k] || k).join(' · ');
// 회의는 6,000원으로 줄이는 장치(⚙ meetSmall)가 켜져 있을 때만 (꺼져 있으면 큰 금액으로 통과하니 예전 거절)
export const ttOn = cfg => cfg?.twoTier === 'on' && cfg.mode !== 'hand';
export const ttMeet = cfg => ttOn(cfg) && cfg.meetSmall === 'on';
export const ttSt = () => { let s; try { s = load(TT.key, null); } catch { s = null; } return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; };
// 끝난 거래 (순수) · 회의 / 유진 나눠 셈
export function ttStat(trades, mode, from = 0) {
  const T = arr(trades).filter(t => t?.ai?.tt && t.mode === mode && !t.gone && t.pct != null && fin(+t.pct) && (Date.parse(t.at) || 0) >= from), S = X => ({ n: X.length, per: X.length ? r2(X.reduce((s, t) => s + +t.pct, 0) / X.length * 100) : null, win: X.length ? X.filter(t => +t.pct > 0).length / X.length : 0 });
  const by = {}; for (const t of T) for (const k of String(t.ai.tt).split(',')) (by[k] ||= []).push(t);
  return { ...S(T), meet: S(T.filter(t => t.ai.ks)), yj: S(T.filter(t => !t.ai.ks)), by: Object.entries(by).map(([k, X]) => ({ k, ...S(X) })).sort((a, b) => a.per - b.per) };
}
const say1 = (ko, x) => (x.n ? `${ko} ${x.n}건 ${sg(x.per)}원` : '');
export function ttTick(eng, now = Date.now(), { tg = tgRisk } = {}) {
  if (roWatch() || eng?.roOn) return null; const st = ttSt();
  if (!ttOn(eng?.cfg)) { if (st.since) save(TT.key, {}); return null; } // 껐다 켜면 새로 셈
  if (!st.since) { save(TT.key, { since: now, step: 0 }); return null; }
  let T; try { T = load('journal', []); } catch { return null; }
  const x = ttStat(T, eng.cfg.mode || 'dry', st.since), step = x.n >= TT.n ? Math.floor((x.n - TT.n) / TT.again) + 1 : 0;
  if (!(step > (+st.step || 0))) return null;
  save(TT.key, { ...st, step });
  if (!(x.per < TT.base)) return null;
  const t = `🚦 소액 통과 성적 경고: ${x.n}건이 1만원당 ${sg(x.per)}원 (기준 +${TT.base}원보다 낮음 · 승률 ${Math.round(x.win * 100)}%)\n${[say1('회의', x.meet), say1('유진', x.yj)].filter(Boolean).join(' · ')}${x.by[0] ? `\n가장 나쁜 이유: ${ttKo(x.by[0].k)} ${x.by[0].n}건 ${sg(x.by[0].per)}원` : ''}\n예전 거절로 되돌리려면 ⚙ 설정 → 🚦 거절 2단계 → 끔`;
  try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `twotier|${st.since}|${step}`, eng.cfg); } catch { /* 알림만 */ }
  return t;
}
export function ttLine(cfg, trades) {
  if (!ttOn(cfg)) return ''; const st = ttSt(), x = ttStat(trades, cfg.mode || 'dry', st.since || 0);
  return `<p class="note">🚦 소액 통과 (6,000원): ${x.n}/${TT.n}건${x.n ? ` · 1만원당 ${sg(x.per)}원 · ${[say1('회의', x.meet), say1('유진', x.yj)].filter(Boolean).join(' · ')}` : ''}. ${TT.n}건부터 ${TT.again}건마다 보고 +${TT.base}원보다 낮으면 텔레그램으로 알려요.</p>`;
}
