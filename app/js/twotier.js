// 🚦 v228.258 거절 2단계 (대표님 결정 · 실전 · 코드 · AI 0원) ⚙ twoTier 'on' | 'off'(예전 거절)
//  [절대 차단] 0원 — 서진 한 곳에서만: 큰 악재 · 호가 차이 0.25%↑ · 0.5% 안 3배↑ 매도벽 · 위 3칸 매수 잔량 < 내 주문 2배 (meetcode.js decide_risk_verdict)
//  [6,000원 통과] 회의: 추격 매수 · 헌재 0점 · 찬성 모자람 · 재윤·하준 1표나 성적 감점으로 점수 미달 · 보유 코인과 흐름 겹침 (민호 반대·동헌 신호 2개는 예전부터 6,000원)
//                 유진: 급등 추격 · 매수 체결 55% 아래·모름 · 1시간 거래대금 40위 밖 · 호가 차이 0.15~0.25% · 그 기술의 성적 나쁜 시간
//  그대로: 가진 코인 · 손절 뒤 쉼(연속 손실 쉼 포함) · 꺼 둔 신호 · 보유 수·하루 횟수·주문 한도·하루 손실 한도·비상 정지·손절선·목표/손절 계산 · 하준 급등 사냥
//  🔁 v228.260 ⚙ yjAlways 유진 상시 가동 (대표님 결정): 위 '그대로' 중 유진의 꺼 둔 신호 · 손절 뒤 쉼 · 연속 손실 쉼 · 3일 꺼짐 · 호가 한 칸 큼 · 얇은 호가 · 진짜 하락도 6,000원 (꼬리표 eugene_6k_always)
//     그대로 막음: 이미 가진 코인 · 호가 차이 0.25%↑ · 유의/거래종료 공지 · 보유 10개(기술마다 1) · 하루 120번(기술마다 10) · 하루 손실 한도 · 비상 정지 · 손실 한도 안에 손절선을 못 잡는 자리
//  🏎 v228.260 ⚙ fastTrack 시완 신호 패스트트랙 (회의 · fasttrack.js): 점수가 기준 아래여도 · 승인 뒤 기다리지 않고 바로 6,000원 · 회의 매수 1시간 5번까지 (꼬리표 fasttrack_6k)
//  📒 새로 늘어난 거래만 ai.tt(이유)로 따로 적음 → 끝난 거래 20건부터 10건마다 봄 · 1만원당 평균이 +1.4원(대표님 기준)보다 낮으면 텔레그램 (자동으로 안 끔)
import { load, save, roWatch } from './store.js';
import { tgRisk } from './notify.js';
import * as YG from './yjguard.js'; import { ybCool } from './yjbuy.js'; import { rdBlocked } from './setups.js'; // 🔁 부를 때만 읽음

export const TT = Object.freeze({ key: 'twoTierSt', krw: 6000, n: 20, again: 10, base: 1.4, spMax: 0.25 });
export const TT_KO = Object.freeze({ hot: '추격 매수', levi: '헌재 0점', score: '감점으로 점수 미달', cheer: '찬성 모자람', same: '보유 코인과 흐름 겹침', shake: '흔들림 경계(35~40%)', lot: '유진·하준이 가진 코인', add: '가진 코인 추가 매수(본전 근처·수익 중)', setup: '차트 자리 없음(4점↑)', wait: '가격 대기 생략', spr: '호가÷손절 경계', surge: '급등 추격', flow: '매수 체결 55% 아래', unk: '체결 모름', top: '거래대금 40위 밖', spread: '호가 차이 0.15%↑', hour: '성적 나쁜 시간', off: '꺼 둔 신호', off3: '3일 꺼진 신호', cool: '손절·매수 뒤 쉼', black: '연속 손실 쉼', rest: '성적 쉼', rd: '진짜 하락 30분', tick: '호가 한 칸 큼', small: '크기가 최소 주문 아래', thin: '얇은 호가', tgsl: '목표가 손절보다 가까움', yc: '유진 반박', low: '점수가 기준 아래' });
const fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), sg = v => `${v > 0 ? '+' : ''}${v}`, r2 = v => Math.round(v * 100) / 100;
export const ttKo = s => String(s || '').split(',').filter(Boolean).map(k => TT_KO[k] || k).join(' · ');
// 회의는 6,000원으로 줄이는 장치(⚙ meetSmall)가 켜져 있을 때만 (꺼져 있으면 큰 금액으로 통과하니 예전 거절)
export const ttOn = cfg => cfg?.twoTier === 'on' && cfg.mode !== 'hand';
export const ttMeet = cfg => ttOn(cfg) && cfg.meetSmall === 'on';
// 🔁 유진 상시 가동 · 🏎 패스트트랙
export const TAG = Object.freeze({ yj: 'eugene_6k_always', ft: 'fasttrack_6k' }), FT = Object.freeze({ per: 5, ms: 3600e3 }), AB = Object.freeze({ tag: 'add_buy_6k', krw: 6000, dip: 0.1 }); // ➕ v228.263
export const yaOn = cfg => ttOn(cfg) && cfg.yjAlways === 'on', ftOn = cfg => ttMeet(cfg) && cfg.fastTrack === 'on';
const yjVia = v => v === 'desk' || v === 'sqzh' || /^tk:/.test(String(v || ''));
export const yaLane = (cfg, via) => yaOn(cfg) && yjVia(via); // 하준(hunt)은 빼고
// 예전이면 막았을 쉼 → 이유만
export function yaSoft(eng, m, via, now = Date.now()) {
  const out = []; let T = []; try { T = arr(load('journal', [])); } catch { T = []; }
  try { if (YG.yjCoolNo(T, m, now) && !ybCool(eng, m, T, now, via)) out.push('cool'); } catch { out.push('cool'); }
  try { if (eng.cfg?.chartScalp !== 'off' && rdBlocked(m, now)) out.push('rd'); } catch { /* 모름 */ }
  return out;
}
// 최근 1시간 회의 매수 수 (보유 + 끝난 거래 · 나눠 판 것은 한 번)
let ENG = null; export const ttEng = e => { ENG = e; };
export function ftCount(ps, trades, mode, now = Date.now()) {
  const ids = new Set(), add = (x, t) => { if (x?.mode === mode && x.ai?.ks && t > now - FT.ms && t <= now + 60e3) ids.add(x.pid || x.id || `${x.market}${t}`); };
  for (const p of arr(ps)) add(p, +p.openedAt); for (const t of arr(trades).slice(-400)) add(t, +t.opened || Date.parse(t.opened) || 0);
  return ids.size;
}
export function ftFull(now = Date.now()) { try { return !!ENG && ftCount(ENG.openAll?.() || ENG.st?.positions, load('journal', []), ENG.cfg?.mode || 'dry', now) >= FT.per; } catch { return true; } } // 못 세면 안 늘림
// 새 꼬리표 vs 같은 기간 기존 거래 (유진 / 회의)
export function tagStat(trades, mode, from = 0) {
  const T = arr(trades).filter(t => t && t.mode === mode && !t.gone && t.pct != null && fin(+t.pct) && (Date.parse(t.at) || 0) >= from), S = X => ({ n: X.length, per: X.length ? r2(X.reduce((s, t) => s + +t.pct, 0) / X.length * 100) : null, win: X.length ? X.filter(t => +t.pct > 0).length / X.length : 0 });
  const c = (is, tag) => ({ nw: S(T.filter(t => t.ai?.tag === tag)), old: S(T.filter(t => is(t) && t.ai?.tag !== tag)) }); return { yj: c(t => yjVia(t.via), TAG.yj), ft: c(t => t.ai?.ks, TAG.ft) };
}
// 🔗 겹친 신호 수별 · ➕ 추가 매수 몫 vs 같은 거래의 첫 매수 몫 (판 값은 같고 산 값만 다름 · 비용은 그 거래에 든 만큼 똑같이 뺌)
export function msStat(trades, mode) {
  const T = arr(trades).filter(t => t && t.mode === mode && !t.gone && t.pct != null && fin(+t.pct)), S = X => ({ n: X.length, per: X.length ? r2(X.reduce((s, v) => s + v, 0) / X.length * 100) : null, win: X.length ? X.filter(v => v > 0).length / X.length : 0 });
  const A = T.filter(t => t.ai?.ab === AB.tag && t.ai.abx?.a > 0 && t.ai.abx.e0 > 0 && t.exit > 0 && t.entry > 0), leg = (t, e) => (t.exit / e - 1) * 100 - ((t.exit / t.entry - 1) * 100 - +t.pct), m = k => S(T.filter(t => t.ai?.ms === `multi_signal_${k}`).map(t => +t.pct));
  return { m2: m(2), m3: m(3), add: S(A.map(t => leg(t, t.ai.abx.a))), first: S(A.map(t => leg(t, t.ai.abx.e0))) };
}
const say2 = x => (x.n ? `${x.n}건 · 승률 ${Math.round(x.win * 100)}% · ${sg(x.per)}원` : '아직 0건');
export const ttSt = () => { let s; try { s = load(TT.key, null); } catch { s = null; } return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; };
// 끝난 거래 (순수) · 회의 / 유진 나눠 셈
export function ttStat(trades, mode, from = 0) {
  const T = arr(trades).filter(t => t?.ai?.tt && t.mode === mode && !t.gone && t.pct != null && fin(+t.pct) && (Date.parse(t.at) || 0) >= from), S = X => ({ n: X.length, per: X.length ? r2(X.reduce((s, t) => s + +t.pct, 0) / X.length * 100) : null, win: X.length ? X.filter(t => +t.pct > 0).length / X.length : 0 });
  const by = {}; for (const t of T) for (const k of String(t.ai.tt).split(',')) (by[k] ||= []).push(t);
  return { ...S(T), meet: S(T.filter(t => t.ai.ks)), yj: S(T.filter(t => !t.ai.ks)), by: Object.entries(by).map(([k, X]) => ({ k, ...S(X) })).sort((a, b) => a.per - b.per) };
}
const say1 = (ko, x) => (x.n ? `${ko} ${x.n}건 ${sg(x.per)}원` : '');
const tagTx = (cfg, T, st) => { if (!st.tg0) return ''; const g = tagStat(T, cfg.mode || 'dry', st.tg0); return [yaOn(cfg) && `\n🔁 유진 상시 ${say2(g.yj.nw)} (기존 유진 ${say2(g.yj.old)})`, ftOn(cfg) && `\n🏎 패스트트랙 ${say2(g.ft.nw)} (기존 회의 ${say2(g.ft.old)})`].filter(Boolean).join(''); };
export function ttTick(eng, now = Date.now(), { tg = tgRisk } = {}) {
  if (roWatch() || eng?.roOn) return null; const st = ttSt();
  if (!ttOn(eng?.cfg)) { if (st.since) save(TT.key, {}); return null; } // 껐다 켜면 새로 셈
  if (!st.since) { save(TT.key, { since: now, step: 0 }); return null; }
  if (!st.tg0 && (yaOn(eng.cfg) || ftOn(eng.cfg))) { st.tg0 = now; save(TT.key, st); } // 꼬리표 비교 시작
  let T; try { T = load('journal', []); } catch { return null; }
  const x = ttStat(T, eng.cfg.mode || 'dry', st.since), step = x.n >= TT.n ? Math.floor((x.n - TT.n) / TT.again) + 1 : 0;
  if (!(step > (+st.step || 0))) return null;
  save(TT.key, { ...st, step });
  if (!(x.per < TT.base)) return null;
  const t = `🚦 소액 통과 성적 경고: ${x.n}건이 1만원당 ${sg(x.per)}원 (기준 +${TT.base}원보다 낮음 · 승률 ${Math.round(x.win * 100)}%)\n${[say1('회의', x.meet), say1('유진', x.yj)].filter(Boolean).join(' · ')}${x.by[0] ? `\n가장 나쁜 이유: ${ttKo(x.by[0].k)} ${x.by[0].n}건 ${sg(x.by[0].per)}원` : ''}${tagTx(eng.cfg, T, st)}\n예전 거절로 되돌리려면 ⚙ 설정 → 🚦 거절 2단계 → 끔`;
  try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `twotier|${st.since}|${step}`, eng.cfg); } catch { /* 알림만 */ }
  return t;
}
// 새 꼬리표 vs 기존 (실험실 승우 카드 · 1만원당)
function tagRows(cfg, trades, st) {
  const ya = yaOn(cfg), ft = ftOn(cfg); if (!ya && !ft) return '';
  const g = tagStat(trades, cfg.mode || 'dry', st.tg0 || Infinity), z = msStat(trades, cfg.mode || 'dry'), L = (ko, x) => `<tr><td>${ko}</td><td>${x.n}</td><td>${x.n ? `${Math.round(x.win * 100)}%` : '–'}</td><td>${x.n ? `${sg(x.per)}원` : '–'}</td></tr>`;
  return `<table class="zt"><tr><th>소액 따로 보기</th><th>끝난 거래</th><th>승률</th><th>1만원당</th></tr>${ya ? L('🔁 유진 상시 6,000원', g.yj.nw) + L('기존 유진', g.yj.old) : ''}${ft ? L('🏎 패스트트랙 6,000원', g.ft.nw) + L('기존 회의', g.ft.old) : ''}${ya ? L('🔗 유진 신호 2개 겹침', z.m2) + L('🔗 유진 신호 3개↑ 겹침', z.m3) : ''}${ft ? L('➕ 가진 코인 추가 6,000원', z.add) + L('그 거래의 첫 매수', z.first) : ''}</table>`;
}
export function ttLine(cfg, trades) {
  if (!ttOn(cfg)) return ''; const st = ttSt(), x = ttStat(trades, cfg.mode || 'dry', st.since || 0);
  return `<p class="note">🚦 소액 통과 (6,000원): ${x.n}/${TT.n}건${x.n ? ` · 1만원당 ${sg(x.per)}원 · ${[say1('회의', x.meet), say1('유진', x.yj)].filter(Boolean).join(' · ')}` : ''}. ${TT.n}건부터 ${TT.again}건마다 보고 +${TT.base}원보다 낮으면 텔레그램으로 알려요.</p>${tagRows(cfg, trades, st)}`;
}
