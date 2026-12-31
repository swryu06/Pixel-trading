// 🔓 v228.x B안 (대표님 결정: "그림자로 시작하되 증명이 오래 걸리지 않게") · 🔎 회의 관문 현황 카드
//  B1 ⚖ 가중 회의 점수 (⚙ wMeet 'auto' · 그림자 → 증명되면 실전)
//   W = 0.30 분석 직원 (사요 k/n · 직원 몫) + 0.15 다인 계획 (손익 맞음 1 · 관망 0) + 0.20 리스크 위원회 (승인 1 · 조건부 0.5 · 기각 0)
//     + 0.35 승우 (승인 1 · 수정 0.75 · 작게 사기·기준 아래 승인 0.5 · 조건부·근거 없는 기각 0.3 · 위험 코드 있는 기각 0)
//   크기: W ≥ 0.70 ×1 · 0.55~0.70 ×0.5 · 정찰 문턱(0.45)~0.55 ×0.3 · 그 밑 안 삼
//   실전: 보통 길이 못 산 회의 후보 중 (토론까지 간 것) 가장 W 높은 하나를 위 크기로 삼 (조심 관문만 넘김 · 🛎 바닥 매수와 같은 길)
//   늘 막음 (HARD): 공지·BTC 급락·호가 얇음/넓음 · 손절 너무 멂 (> 1.2%) · 기대 수익(p·목표 − (1−p)·손절 − 비용) ≤ 0 · 들고 있는 코인(손실 중 포함)
//     + 엔진 관문 그대로: 킬·브레이커·하루 손실·보유 수·현금·한 코인 한도·최소 주문 (propose 의 HARD)
//   정찰 자격 (대표님 주의: 보통 자리 −0.35% t −9): 🪑 바꾼 자리 · 증명된 출처(seatq) · 사요 ≥ 5 · 자리 기대(합의 기대) > 0 중 하나
//  B2 ⏱ 기회비용 (⚙ oppCost 'auto'): 회의 길 매수 없이 60분마다 정찰 문턱 −0.025 (바닥 0.38) · 사면 처음으로 · 실전이면 승우 user 에 한 줄
//   🛎 바닥 매수와 같은 시계 (마지막 회의 길 매수) · 한 회의에 구제 매수는 하나만 (W 가 고르면 🛎 안 함 · W 가 못 고르면 🛎 ×0.3) → 겹치지 않음 · ×1 위로 안 감
//  B3 ⚡ 스캘핑 기준 (⚙ scalpCrit 'auto'): 확신도 관문의 📊 차트 방향(15분·1시간·4시간) 칸 대신 1·5분 짧은 칸
//   (거래대금 배수 · 체결 매수 비율 · 호가 쏠림 · 5분 EMA20 위 회복 · 각 −1~+1 → 같은 −3~+3 자리) · 실전이면 승우 자료에서 하루 VaR(일봉 위험) 뺌
//   구제 후보 손익은 R:R ≥ 1 대신 기대 수익 > 0 (p = 승우 확신을 0.5 쪽으로 절반 당긴 값)
//  B4 🚩 정찰 청산 (⚙ scoutExit 'live'): ×0.3·×0.5 구제 매수(⚖ · 🛎) → 최대 25분 · 손절 0.5~0.8% · +0.4% 에서 본전 (보유 칸만 · exitx.js 안 바꿈)
//  ✅ 빠른 증명: 그림자 줄을 20·60분 뒤 5분봉으로 '샀다면' 채점 (비용 뺌 · 회의 뒤 봉만 → 엿보기 없음)
//   n ≥ 15 · 평균 > 0 · t > 1.0 → 실전 · 또는 48시간 지나고 n ≥ 10 · 평균 > 0 → 실전
//   ↩ 실전 뒤 그 꼬리표 거래 최근 15건 합 < −1.5% 또는 최근 20건 평균 < 0 → 그림자로 (그 뒤 줄만 다시 셈)
//  🔎 관문 현황 (매일 칸 · 8일): 승우 앞/뒤 막힌 곳 · 승우 결재 한도 (회의·작전 · 다 쓴 때) · 직원 찬성/관망 오늘 vs 7일 · 거절 이유 Top 3 '샀다면' · B안 상태 · ⭐ 길
//  🚩 v228.x 정찰 실전 (대표님 결정 1 · ⚙ 'scout' 기본 · 'auto' 는 한 번 옮김 scV1): 바로 실전이지만 증명 전엔 구제 매수 늘 ×0.3
//   실전 ⚖ 꼬리표 거래로 증명(15건↑ 평균+ t>1 · 또는 48시간 10건↑ 평균+) → ×0.5·×1 풀림 (= 예전 자동 실전)
//   W ≥ 지금 정찰 문턱 + HARD 통과면 보통 자리 후보도 (하루 4건까지 · 증명 뒤에도 늘 ×0.3) · 15분에 1번 · 하루 12번 · 최근 15건 합 < −1.5% → 3일 그림자
//  가벼운 모듈 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js 안 바꿈 · 서버 → 폰 1.5KB 안
import { load, save } from './store.js';
import { exitWhy } from './analog.js';
import { lastMeetBuy, isMeetVia } from './meetfloor.js';
import { capRead } from './zenoff.js';
import { sqSources, sqStats } from './seatq.js';
import { confOf, confInput } from './confgate.js';
import { isScalp } from './sim.js';

export const AB = Object.freeze({
  st: 'abMeetSt', log: 'abMeetLog', day: 'abGateDay', days: 8, dayRows: 80, dedupMin: 30,
  w: Object.freeze({ a: 0.30, d: 0.15, r: 0.20, s: 0.35 }), t1: 0.70, t2: 0.55, t3: 0.45, k1: 1, k2: 0.5, k3: 0.3,
  ocStep: 0.025, ocMin: 60, ocFloor: 0.38,
  spHalf: 0.12, stopMax: 1.2, gapMs: 20 * 60e3, dayMax: 10, coinMs: 3 * 3600e3, minKRW: 6000,
  proofN: 15, proofT: 1.0, fastMs: 48 * 3600e3, fastN: 10, revN: 15, revSum: -1.5, revM: 20,
  gradeMin: 65, maxAgeH: 16, perRun: 10, tickMs: 10 * 60e3, minBars: 4,
  sxMin: 25, sxLo: 0.5, sxHi: 0.8, sxBe: 0.4, memoMs: 30e3, slimMax: 1500,
  scK: 0.3, scGapMs: 15 * 60e3, scDayMax: 12, scNeDay: 4, scRestMs: 3 * 86400e3, // 🚩 정찰 실전: ×0.3 · 15분에 1번 · 하루 12번 · 보통 자리 하루 4번 · 되돌리면 3일 그림자
});
export const AB_PARTS = Object.freeze(['w', 'o', 's']);
export const AB_KO = Object.freeze({ w: '⚖ 가중 회의 점수', o: '⏱ 기회비용', s: '⚡ 스캘핑 기준' });
const SET_OF = Object.freeze({ w: 'wMeet', o: 'oppCost', s: 'scalpCrit' });
export const AB_MODES = Object.freeze(['scout', 'auto', 'shadow', 'off']); // 🚩 'scout' 정찰 실전 (기본)
export const HARD_CODES = Object.freeze(['notice', 'btc_drop', 'thin_book']);
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const won = v => Math.round(+v || 0).toLocaleString();
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const codesOf = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && /^[a-z_]{2,16}$/.test(x)) : []);

// ── ⚙ 모드 · 상태 ─────────────────────────────────────────────────────
export const abMode = (cfg, k) => { const v = cfg?.[SET_OF[k]]; return AB_MODES.includes(v) ? v : 'scout'; };
export const sxMode = cfg => (cfg?.scoutExit === 'off' ? 'off' : 'live');
export function abState() { try { const s = load(AB.st, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } }
const putSt = s => { try { save(AB.st, s); } catch { /* 기록만 */ } return s; };
const partOf = (st, k) => (st?.p?.[k] && typeof st.p[k] === 'object' ? st.p[k] : {});
// 실전인가: ⚙ 자동 + 증명됨 · 🚩 정찰: 되돌려 3일 쉬는 중이 아니면 늘 실전
export const scRest = (st, k, now = Date.now()) => +partOf(st, k).sr > now;
export const abLive = (cfg, k, st = abState(), now = Date.now()) => { const md = abMode(cfg, k); return md === 'auto' ? partOf(st, k).on === true : md === 'scout' ? !scRest(st, k, now) : false; };
// 🚩 정찰 실전인데 아직 증명 전 (→ 구제 매수 ×0.3 상한)
export const abScout = (cfg, k, st = abState(), now = Date.now()) => abMode(cfg, k) === 'scout' && !scRest(st, k, now) && partOf(st, k).on !== true;
// 상태 한 글자: 'off' · 'shadow' · 'scout' · 'live'
export const abPhase = (cfg, k, st = abState(), now = Date.now()) => (abMode(cfg, k) === 'off' ? 'off' : abScout(cfg, k, st, now) ? 'scout' : abLive(cfg, k, st, now) ? 'live' : 'shadow');

// ── 기록 줄 { at, m, px, hs?, rt, sp, tp, t(이유 꼬리표), k?('w'|'o'|'s'), W?, q?(크기), e?(정찰 자격), hv?(HARD), b?(실제로 삼), g?[20분, 60분], gx? } ──
export function abRows() { try { const a = load(AB.log, []); return Array.isArray(a) ? a.filter(r => r && typeof r === 'object' && typeof r.m === 'string' && fin(r.at)) : []; } catch { return []; } }
// 8일 · 하루 AB.dayRows 줄 (넘치면 이유 줄(k 없음)부터 버림)
export function abPrune(rows, now = Date.now()) {
  const ok = (rows || []).filter(r => r && fin(r.at) && r.at <= now + 60e3 && now - r.at <= AB.days * 86400e3).sort((a, b) => a.at - b.at);
  const byD = {};
  for (const r of ok) (byD[kd(r.at)] ||= []).push(r);
  const out = [];
  for (const xs of Object.values(byD)) {
    if (xs.length <= AB.dayRows) { out.push(...xs); continue; }
    const keep = [...xs.filter(r => r.k), ...xs.filter(r => !r.k)].slice(0, AB.dayRows);
    out.push(...keep);
  }
  return out.sort((a, b) => a.at - b.at);
}
const putRows = (rows, now = Date.now()) => { try { save(AB.log, abPrune(rows, now)); } catch { /* 기록만 */ } };

// ── B1 ⚖ 가중 회의 점수 (순수) ─────────────────────────────────────────
//  r: 회의 후보 결과 · b: 점수판 줄 (cnK · cnV · cnS 직원 몫 · cn 합의 기대) · o.sc: ⚡ 스캘핑 기준 실전 (R:R 만 걸린 반대 → 0.5 조건)
//  → null (토론 전 끝남: 점수 미달·🔮·한도·감사) | { W, x: { a, d, r, s } }
export const reached = r => !!r && ['zen', 'risk', 'ace'].includes(r.reason);
export function wParts(r, b = null, o = {}) {
  if (!reached(r)) return null;
  const x = {};
  const k = +b?.cnK, n = Math.max(+b?.cnV || 0, fin(k) ? k : 0, 1);
  if (fin(k)) { const sh = fin(+b?.cnS) ? +b.cnS : fin(+b?.cn) ? +b.cn : 0; x.a = 0.6 * clamp(k / Math.max(n, 6), 0, 1) + 0.4 * clamp(0.5 + sh / 0.4, 0, 1); }
  if (r.reason === 'zen') x.d = 0; else if (r.zen?.verdict === 'BUY') x.d = 1;
  const hk = r.guard?.team?.hk || null;
  if (r.reason === 'risk') {
    const rrOnly = !!o.sc && rrOnlyNo(r);
    x.r = rrOnly && evOf(r, o).ev > 0 ? 0.5 : 0;
  } else if (hk && typeof hk.verdict === 'string') x.r = hk.verdict === 'approve' ? 1 : hk.verdict === 'modify' ? 0.5 : 0;
  else if (r.guard?.team) { const t = ['AGGR', 'NEUT', 'CONS'].map(q => r.guard.team[q]).filter(v => v && typeof v.approve === 'boolean'); if (t.length) x.r = t.filter(v => v.approve).length / t.length; }
  if (r.reason !== 'ace' || !r.ace) x.s = 0;
  else {
    const a = r.ace, v = String(a.verdict || '');
    if (a.amS || a.decision === 'SMALL_BUY' || a.am === '5') x.s = 0.5;
    else if (r.bh || a.bar?.from === 'BUY') x.s = 0.5; // 승인했지만 확신이 기준 아래
    else if (v === 'approve' || (!v && a.decision === 'BUY')) x.s = 1;
    else if (v === 'modify') x.s = 0.75;
    else if (a.cond) x.s = 0.3;
    else x.s = codesOf(a.risk_codes).length ? 0 : 0.3;
  }
  const ks = Object.keys(x); if (!ks.length) return null;
  const Wt = ks.reduce((s, q) => s + AB.w[q], 0), W = ks.reduce((s, q) => s + AB.w[q] * x[q], 0) / Wt;
  return { W: r3(W), x: Object.fromEntries(ks.map(q => [q, r2(x[q])])) };
}
// 리스크 위원회 반대가 손익 비율(R:R)만 때문인가 (서진 rrNo 하나 · 다른 반대 없음 · 🧱 코드 바닥 글에 '손익')
export function rrOnlyNo(r) {
  const t = r?.guard?.team || {}, no = ['AGGR', 'NEUT', 'CONS'].filter(q => t[q]?.approve === false);
  if (no.length !== 1 || no[0] !== 'NEUT' || !t.NEUT?.rrNo) return false;
  return !String(r.riskWhy || '').includes('반대:') || /손익/.test(String(r.riskWhy || ''));
}
export const tierOf = (W, thr = AB.t3) => (!fin(W) ? 0 : W >= AB.t1 ? AB.k1 : W >= AB.t2 ? AB.k2 : W >= thr - 1e-9 ? AB.k3 : 0);
// B2 정찰 문턱: 회의 길 매수 없이 60분마다 −0.025 (바닥 0.38)
export const ocThr = idleMin => Math.max(AB.ocFloor, r3(AB.t3 - AB.ocStep * Math.floor(Math.max(0, +idleMin || 0) / AB.ocMin)));
// 계획 손절·목표 % (계획 → 시완)
export function planPct(r, px) {
  const st = +r?.plan?.stop_price, tg = +r?.plan?.target_price;
  if (px > 0 && st > 0 && st < px && tg > px) return { sp: (px - st) / px * 100, tp: (tg - px) / px * 100 };
  const s = +r?.pick?.sim?.stopPct, t = +r?.pick?.sim?.targetPct;
  return fin(s) && s > 0 && fin(t) && t > 0 ? { sp: s, tp: t } : null;
}
// B3 기대 수익 (R:R 대신): p = 승우 확신을 0.5 쪽으로 절반 (없으면 W 로) · EV = p·목표 − (1−p)·손절 − 왕복 비용
export function evOf(r, o = {}) {
  const px = +r?.pick?.ticker?.price, pp = planPct(r, px), rt = fin(o.rt) ? o.rt : 0.2;
  if (!pp) return { ev: null };
  const c = +r?.ace?.confidence, p = fin(c) && c > 0 ? clamp(0.5 + (c / 100 - 0.5) * 0.5, 0.3, 0.7) : clamp(0.35 + 0.3 * (fin(o.W) ? o.W : 0.5), 0.3, 0.65);
  const sp = o.scout ? sxSp(pp.sp) : pp.sp;
  return { ev: r3(p * pp.tp - (1 - p) * sp - rt), p: r2(p), sp: r2(sp), tp: r2(pp.tp) };
}
// 정찰 자격 (대표님 주의)
export function eligible(b, proven = null) {
  if (!b) return false;
  const so = String(b.so || '');
  if (so === 'q') return true;
  if (so && proven instanceof Set && proven.has(so)) return true;
  if (fin(+b.cnK) && +b.cnK >= 5) return true;
  return fin(+b.cn) && +b.cn > 0;
}
const provenSet = now => { try { return new Set(sqSources(sqStats(now)).map(x => x.k)); } catch { return new Set(); } };
// HARD 막음 (순수) → '' | 이유
export function hardNo(r, cfg = {}, o = {}) {
  const codes = [...codesOf(r?.ace?.risk_codes), ...codesOf(r?.zen?.risk_codes), ...['AGGR', 'NEUT', 'CONS'].flatMap(q => codesOf(r?.guard?.team?.[q]?.risk_codes))];
  const h = codes.find(c => HARD_CODES.includes(c)); if (h) return h;
  // 🔧 검사: 민호 안전 반대(hard: 유동성·뉴스·손절 폭) · 점수판 큰 악재(hv) 도 늘 막음
  const tm = r?.guard?.team || {}, hd = [tm.hk?.hard, tm.CONS?.hard, tm.CONS?.haiku?.hard].find(x => typeof x === 'string' && x);
  if (hd) return 'safe_' + String(hd).replace(/[^a-z_]/g, '').slice(0, 10);
  if (o.b?.hv) return 'hv';
  const sp0 = +r?.pick?.book?.spreadPct;
  if (!fin(sp0)) return 'spread';
  if (sp0 / 2 > AB.spHalf + 1e-9) return 'spread';
  const px = +r?.pick?.ticker?.price, pp = planPct(r, px);
  if (!(px > 0) || !pp) return 'plan';
  if (pp.sp > AB.stopMax + 1e-9) return 'stopfar';
  if ((o.held || []).includes(r.market)) return 'held';
  return '';
}
// 🚩 정찰 손절 %: 0.8% 위면 0.8% 로 좁힘 · 이미 0.5% 보다 좁으면 그대로 (🔧 검사: 넓히지는 않음 · 계획 손절보다 위험을 키우지 않게)
export const sxSp = sp => (fin(+sp) && +sp > 0 ? Math.min(+sp, AB.sxHi) : AB.sxHi);
export const rtOf = (cfg = {}, sp = 0) => ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2 + (fin(+sp) ? +sp : 0);

// ── 이유 꼬리표 (순수 · 관문 현황 Top 3 · 그림자 줄) ─────────────────────
export function tagOf(r, out = '') {
  const rs = String(r?.reason || '');
  if (rs === 'risk') return String(r.riskWhy || '').startsWith('🧱') ? 'floor' : 'risk';
  if (rs === 'zen') return 'zen';
  if (rs === 'ace') {
    if (r.decision === 'BUY') return ['conf', 'lowconf', 'fee'].includes(out) ? out : 'gate';
    if (r.bh) return 'bar';
    const c = codesOf(r.ace?.risk_codes); return c[0] || 'nocode';
  }
  return ['weak', 'orc', 'zocap', 'insp'].includes(rs) ? rs : 'etc';
}
export const TAG_KO = Object.freeze({ floor: '🧱 코드 바닥(R:R)', risk: '🛡 위원회 기각', zen: '📝 다인 관망', conf: '확신 기준', lowconf: '🎚 확신도', fee: '💸 수수료', gate: '매수 직전 관문', bar: '기준 미달', nocode: '근거 없는 기각', weak: '점수 미달', orc: '🔮 거절 예측', zocap: '🧑‍⚖️ 승우 한도', insp: '🔍 다인 감사', etc: '기타',
  resistance: '바로 위 저항', chasing_top: '꼭대기 추격', sell_pressure: '매도 쏠림', no_volume: '거래 없음', notice: '공지', thin_book: '호가 얇음', btc_drop: 'BTC 급락', data_conflict: '숫자 안 맞음', downtrend: '하락 추세', market_weak: '시장 약세' });

// ── 🔎 하루 칸 (승우 앞/뒤 · 직원 찬반 · ⭐) ─────────────────────────────
const STAFF = Object.freeze(['an', 'dn', 'tg', 'sj', 'mh', 'sw']);
export const STAFF_KO = Object.freeze({ an: '분석', dn: '다인', tg: '태오', sj: '서진', mh: '민호', sw: '승우' });
export function abDays() { try { const d = load(AB.day, null); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; } }
const emptyDay = d => ({ d, m: 0, pre: {}, post: {}, rej: {}, st: {}, sg: 0, wm: 0 });
export function abBucket(days, now = Date.now()) {
  const d = kd(now), o = days[d] && typeof days[d] === 'object' ? days[d] : emptyDay(d);
  for (const k of ['pre', 'post', 'rej', 'st']) if (!o[k] || typeof o[k] !== 'object') o[k] = {};
  days[d] = o;
  for (const k of Object.keys(days).sort().slice(0, -AB.days)) delete days[k]; // 8일만
  return o;
}
const inc = (o, k, n = 1) => { o[k] = (+o[k] || 0) + n; };
const vote = (st, k, yes) => { const v = Array.isArray(st[k]) ? st[k] : [0, 0]; v[yes ? 0 : 1]++; st[k] = v; };
// 회의 한 번 셈 (순수에 가깝게: days 를 고침) · res + 엔진 결과 out
export function abCount(days, res, out, now = Date.now()) {
  if (!res || typeof res !== 'object') return null;
  const B = abBucket(days, now);
  B.m++;
  const list = [[res, out]], seen = new Set();
  for (const o of res.others || []) if (o && o !== res) list.push([o, o.reason || '']);
  if (res.reason === 'weak' && !res.market) inc(B.pre, 'weak');
  for (const [r, o] of list) {
    if (!r?.market || seen.has(r.market) || r.reason === 'error') continue;
    seen.add(r.market);
    if (r.strong) B.sg++;
    const t = tagOf(r, o), rs = String(r.reason || '');
    if (['weak', 'orc', 'zocap', 'insp', 'zen'].includes(rs) || t === 'floor' || t === 'risk') inc(B.pre, t);
    else if (rs === 'ace') {
      if (r.decision === 'BUY') inc(B.post, o === 'buy' || o === 'probe' ? 'buy' : ['conf', 'lowconf', 'fee'].includes(o) ? o : 'etc');
      else if (r.bh) inc(B.post, 'bar');
      else { inc(B.post, 'rej'); const c = codesOf(r.ace?.risk_codes)[0] || 'nocode'; if (B.rej[c] || Object.keys(B.rej).length < 12) inc(B.rej, c); }
    }
    // 직원 찬성/관망
    const b = (res.board || []).find(x => x?.market === r.market);
    if (fin(+b?.cnK)) { const k = +b.cnK, n = Math.max(+b.cnV || 0, k); const v = Array.isArray(B.st.an) ? B.st.an : [0, 0]; v[0] += k; v[1] += Math.max(0, n - k); B.st.an = v; }
    if (reached(r) && r.zen && typeof r.zen.verdict === 'string') vote(B.st, 'dn', r.zen.verdict === 'BUY');
    const tm = r.guard?.team || {};
    for (const [q, k] of [['AGGR', 'tg'], ['NEUT', 'sj'], ['CONS', 'mh']]) if (typeof tm[q]?.approve === 'boolean') vote(B.st, k, tm[q].approve);
    if (rs === 'ace' && r.ace) vote(B.st, 'sw', r.decision === 'BUY' || !!r.bh || ['approve', 'modify'].includes(r.ace.verdict));
  }
  return B;
}

// ── 그림자 줄 만들기 (회의 끝) ───────────────────────────────────────
//  보통 길이 못 산 후보마다 이유 줄 · W 가 정찰 이상이면 k 'w' (기회비용으로만 닿았으면 'o')
export function abMeetRows(res, out, cfg = {}, o = {}) {
  const now = o.now ?? Date.now(), rows = [], idle = fin(o.idleMin) ? o.idleMin : 0, thrO = ocThr(idle), proven = o.proven || null, sc = !!o.sc;
  const list = [[res, out]];
  for (const x of res?.others || []) if (x && x !== res) list.push([x, x.reason || '']);
  for (const [r, ot] of list) {
    if (!r?.market || r.reason === 'error' || rows.some(x => x.m === r.market)) continue;
    if (ot === 'buy' || ot === 'probe') continue;
    const px0 = +r.pick?.ticker?.price; if (!(px0 > 0)) continue;
    const spr = +r.pick?.book?.spreadPct, hs = fin(spr) && spr > 0 ? spr / 2 : 0, rt = r3(rtOf(cfg, fin(spr) ? spr : 0));
    const pp = planPct(r, px0);
    const row = { at: now, m: r.market, px: +(px0 * (1 + hs / 100)).toPrecision(8), rt, t: tagOf(r, ot), ...(hs > 0 ? { hs: r3(hs) } : {}), ...(pp ? { sp: r3(pp.sp), tp: r3(pp.tp) } : {}) };
    const b = (res.board || []).find(x => x?.market === r.market) || null;
    const w = wParts(r, b, { sc, rt });
    if (w && pp) {
      const q = tierOf(w.W), qo = tierOf(w.W, thrO);
      if (q || qo) {
        const hv = hardNo(r, cfg, { held: o.held || [], b }), e = eligible(b, proven), ev = evOf(r, { rt, W: w.W, scout: (q || qo) <= 0.5 }).ev;
        Object.assign(row, { k: q ? 'w' : 'o', W: w.W, q: q || qo, ...(e ? { e: 1 } : {}), ...(hv ? { hv } : !(ev > 0) ? { hv: 'ev' } : !wmOk(r) ? { hv: 'nok' } : {}), ...(b?.so ? { so: String(b.so).slice(0, 2) } : {}) });
      }
    }
    rows.push(row);
  }
  return rows;
}
// 같은 코인 30분 안: 더 센 줄(k 있는 줄 > 이유 줄)만
export function abMerge(rows, add) {
  const out = [...rows]; let n = 0;
  for (const x of add) {
    const i = out.findIndex(y => y.m === x.m && !y.g && Math.abs(x.at - y.at) < AB.dedupMin * 60e3 && (y.k === 's') === (x.k === 's'));
    if (i < 0) { out.push(x); n++; continue; }
    if (x.k && !out[i].k) { out[i] = x; n++; }
  }
  return { rows: out, n };
}

// ── 채점 (20분 · 60분 · 비용 뺌) ────────────────────────────────────────
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
export function abOutcome(row, w) {
  if (!Array.isArray(w) || w.length < AB.minBars) return null;
  const o = +w[0].open, px = o > 0 ? o * (1 + (fin(row.hs) ? row.hs : 0) / 100) : row.px;
  if (!(px > 0)) return null;
  const rt = fin(row.rt) ? row.rt : 0, sc = row.k === 'w' || row.k === 'o';
  const t20 = row.at + 20 * 60e3, w20 = w.filter(k => k.t < t20);
  if (!w20.length) return null;
  const plan = fin(row.sp) && fin(row.tp);
  const ex = (bars, scout) => {
    if (!plan) return (bars.at(-1).close / px - 1) * 100;
    const sp = scout ? sxSp(row.sp) : row.sp;
    return exitWhy(px, bars, sp, row.tp, { rt, maxBars: bars.length, ...(scout ? { beAt: AB.sxBe } : {}) }).r;
  };
  return [r3(ex(w20, sc) - rt), r3(ex(w, false) - rt)]; // 20분: 정찰 줄은 정찰 청산 규칙(좁힌 손절 · +0.4% 본전) · 60분: 회의 계획 그대로
}
let busy = null;
export function abGrade(api, now = Date.now(), o = {}) {
  if (busy) return busy;
  busy = abGrade0(api, now, o).finally(() => { busy = null; });
  return busy;
}
async function abGrade0(api, now, o) {
  const rows = abRows(); let n = 0;
  const T = o.trades || [];
  for (const r of rows) if (!r.b && r.k && now - r.at >= 2 * 60e3 && now - r.at < 40 * 60e3 && T.some(t => t && t.market === r.m && (Date.parse(t.opened || '') || +t.openedAt || 0) >= r.at - 60e3 && (Date.parse(t.opened || '') || +t.openedAt || 0) <= r.at + 30 * 60e3)) { r.b = 1; n++; }
  const due = rows.filter(r => !r.g && !r.gx && now - r.at >= AB.gradeMin * 60e3), byM = {};
  for (const r of due) { if (now - r.at > AB.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, AB.perRun)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) { const g = abOutcome(r, cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3)); if (g) { r.g = g; n++; } else if (now - r.at > 3 * 3600e3) { r.gx = 1; n++; } }
  }
  if (n) { const cur = abRows(), keep = new Map(rows.map(r => [`${r.m}|${r.at}|${r.k || ''}`, r])); putRows(cur.map(r => keep.get(`${r.m}|${r.at}|${r.k || ''}`) || r), now); }
  return n;
}

// ── ✅ 증명 · ↩ 되돌리기 (순수) ─────────────────────────────────────────
export const stat = xs => { const n = xs.length; if (!n) return { n: 0, m: null, t: null }; const m = xs.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; return { n, m: r3(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : m > 0 ? 99 : m < 0 ? -99 : 0 }; };
// 그림자 값: 'w'·'o' 정찰 자격 · HARD 아님 · 실제로 안 산 줄의 20분 값 · 's' 는 60분 값
export function shadowVals(rows, k, from = 0) {
  return (rows || []).filter(r => r?.k === k && Array.isArray(r.g) && r.at >= from && !r.b && !r.hv && (k === 's' || r.e)).map(r => (k === 's' ? r.g[1] : r.g[0])).filter(fin);
}
export function proofOk(S, since, now = Date.now()) {
  if (!S || !(S.n > 0) || !(S.m > 0)) return false;
  if (S.n >= AB.proofN && S.t > AB.proofT) return true;
  return now - (+since || 0) >= AB.fastMs && S.n >= AB.fastN;
}
// 그 장치로 실제 산 거래 (꼬리표)
export const liveTag = k => (k === 'o' ? t => !!t?.ai?.wmo : k === 's' ? t => !!t?.ai?.scx : t => !!t?.ai?.wm && !t.ai.wmo);
export function revertWhy(xs) {
  const a = xs.slice(-AB.revN), s = a.reduce((x, y) => x + y, 0);
  if (a.length >= AB.revN && s < AB.revSum) return `최근 ${a.length}건 합 ${sg(s)}% < ${AB.revSum}%`;
  const b = xs.slice(-AB.revM), m = b.length ? b.reduce((x, y) => x + y, 0) / b.length : 0;
  if (b.length >= AB.revM && m < 0) return `최근 ${b.length}건 평균 ${sg(m)}% < 0`;
  return '';
}
// 10분마다: 부분마다 증명 → 실전 · 실전 → 되돌리기 → [말]
export function abStep(cfg, { now = Date.now(), rows = abRows(), trades = [] } = {}) {
  const st = abState(), says = [];
  st.p = st.p && typeof st.p === 'object' ? st.p : {};
  const md = cfg?.mode || 'dry';
  for (const k of AB_PARTS) {
    if (abMode(cfg, k) === 'off') continue;
    const P = st.p[k] = { ...partOf(st, k) };
    if (!fin(P.from)) P.from = now;
    if (abMode(cfg, k) === 'scout') { const t = scStep(P, k, md, trades, rows, now); if (t) says.push(t); continue; }
    if (P.on === true) {
      const xs = (trades || []).filter(t => t && !t.gone && fin(+t.pct) && (t.mode || 'dry') === md && liveTag(k)(t) && (Date.parse(t.opened || t.at) || 0) >= (+P.at || 0)).sort((a, b) => (Date.parse(a.opened || a.at) || 0) - (Date.parse(b.opened || b.at) || 0)).map(t => +t.pct);
      const why = revertWhy(xs);
      if (why) { Object.assign(P, { on: false, from: now, back: now, why }); says.push(`↩ ${AB_KO[k]}: ${why} → 다시 그림자 (그 뒤 줄만 셈)`); }
      continue;
    }
    const S = stat(shadowVals(rows, k, P.from));
    P.g = { n: S.n, m: S.m, t: S.t };
    if (abMode(cfg, k) === 'auto' && proofOk(S, P.from, now)) { Object.assign(P, { on: true, at: now }); delete P.why; says.push(`✅ ${AB_KO[k]}: 그림자 ${S.n}건 평균 ${sg(S.m)}% · t ${S.t} → 실전`); }
  }
  st.chk = now;
  putSt(st);
  return says;
}

// 🚩 정찰 실전 한 부분 (P 를 고침) → 말 | ''
//  쉼(sr) 끝 → 다시 정찰 (그 뒤 거래만) · 실전 꼬리표 거래(sa 뒤) 최근 15건 합 < −1.5% (풀린 뒤엔 20건 평균 < 0 도) → 3일 그림자
//  증명 전: 실전 거래로 proofOk → on (×0.5·×1 풀림)
const tOpen = t => Date.parse(t?.opened || t?.at) || 0;
export const scLive = (trades, k, md, from = 0) => (trades || []).filter(t => t && !t.gone && fin(+t.pct) && (t.mode || 'dry') === md && liveTag(k)(t) && tOpen(t) >= (+from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).map(t => +t.pct);
export function scStep(P, k, md, trades, rows, now = Date.now()) {
  if (+P.sr > now) { const S = stat(shadowVals(rows, k, P.from)); P.g = { n: S.n, m: S.m, t: S.t }; return ''; }
  let say = '';
  if (+P.sr > 0) { delete P.sr; P.sa = now; P.on = false; say = `🚩 ${AB_KO[k]}: 3일 그림자 끝 → 다시 정찰 실전 (×${AB.scK} · 그 뒤 거래만 셈)`; }
  if (!fin(P.sa)) P.sa = now;
  const xs = scLive(trades, k, md, P.sa), a = xs.slice(-AB.revN), s = a.reduce((x, y) => x + y, 0);
  const why = P.on === true ? revertWhy(xs) : a.length >= AB.revN && s < AB.revSum ? `최근 ${a.length}건 합 ${sg(s)}% < ${AB.revSum}%` : '';
  if (why) { Object.assign(P, { on: false, sr: now + AB.scRestMs, from: now, back: now, why }); return `↩ 🚩 ${AB_KO[k]} 정찰: ${why} → 3일 그림자 (${kd(now + AB.scRestMs).slice(5)} 까지)`; }
  const S = stat(xs); P.L = { n: S.n, m: S.m, t: S.t };
  if (P.on !== true && proofOk(S, P.sa, now)) { Object.assign(P, { on: true, at: now }); delete P.why; return `✅ ${AB_KO[k]}: 정찰 실전 ${S.n}건 평균 ${sg(S.m)}% · t ${S.t} → 증명 · ×0.5·×1 풀림`; }
  return say;
}

// ── B2 ⏱ 회의 길 매수 시계 · 승우 한 줄 ─────────────────────────────────
export function mbOf(trades = [], positions = [], mode = 'dry', now = Date.now()) {
  const d = kd(now), tO = t => Date.parse(t?.opened || '') || +t?.openedAt || 0;
  const n = [...(trades || []).filter(t => t && !t.gone && (t.mode || 'dry') === mode), ...(positions || []).filter(p => p && (p.mode || 'dry') === mode)].filter(t => isMeetVia(t.via) && kd(tO(t)) === d).length;
  return { d, n, last: lastMeetBuy(trades, positions, mode) || 0 };
}
// 승우 user 한 줄 (⚙ oppCost 실전일 때만 · 60분↑ 못 샀을 때만)
export function ocLine(cfg, now = Date.now(), st = abState()) {
  try {
    if (!abLive(cfg, 'o', st, now)) return '';
    const mb = st.mb, since = Math.max(+mb?.last || 0, +st.since || 0, +st.ws || 0); // 🔧 검사: 근무 시작(ws)부터 셈 (밤사이 쉰 시간은 '못 산 시간' 아님)
    if (!(since > 0)) return '';
    const mins = Math.floor((now - since) / 60e3); if (mins < AB.ocMin) return '';
    const n = mb?.d === kd(now) ? +mb.n || 0 : 0;
    return `⏱ 오늘 회의 매수 ${n}건 · 마지막 회의 매수 뒤 ${mins}분 (지나친 관망으로 놓친 기회도 리스크 · 데이터로 확인된 위험이 없으면 작게라도)`;
  } catch { return ''; }
}

// ── B3 ⚡ 짧은 칸 (−3~+3 · 📊 차트 방향 자리) ─────────────────────────
export function stScore(pick) {
  const sf = pick?.sf, tp = pick?.tape, bk = pick?.book;
  if (!sf && !tp && !bk) return null;
  let s = 0, n = 0;
  const v = +sf?.value5mVsAvg; if (fin(v)) { s += v >= 1.5 ? 1 : v < 0.8 ? -1 : 0; n++; }
  const bp = +tp?.buyPct; if (fin(bp)) { s += bp >= 55 ? 1 : bp <= 45 ? -1 : 0; n++; }
  const im = +bk?.imbalance; if (fin(im)) { s += im >= 0.2 ? 1 : im <= -0.2 ? -1 : 0; n++; }
  const ab = sf?.m5?.aboveEma20, r5 = +sf?.ret5m; if (typeof ab === 'boolean' && fin(r5)) { s += ab && r5 > 0 ? 1 : !ab && r5 < 0 ? -1 : 0; n++; }
  return n >= 2 ? clamp(s, -3, 3) : null;
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const isSc = cfg => isScalp(cfg);
export function abInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.abInst) return;
  P.abInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 회의 끝 (🛎 meetfloor buyStep 고리가 부름 · 🛎 보다 먼저): 셈 · 그림자 줄 · ⚖ 실전 구제 → 구제 결과 | null
  P.abAfterMeet = async function (res, out, now = Date.now()) { return abAfterMeet(this, res, out, now); };
  // ⚡ 확신도 관문의 📊 칸 (실전: 짧은 칸으로 · 그림자: 막혔는데 짧은 칸이면 통과였을 것 기록)
  wrap('v196Pre', function (o, a) {
    const res = a[0], cfg = this.cfg || {};
    if (!res || abMode(cfg, 's') === 'off' || !isSc(cfg) || res.mf || res.wm) return o.apply(this, a);
    let s = null; try { s = stScore(res.pick); } catch { s = null; }
    if (!fin(s)) return o.apply(this, a);
    const b = res.board?.find?.(x => x?.market === res.market) || null;
    if (abLive(cfg, 's')) {
      let vOld = null; try { vOld = confOf(confInput(res)).v; } catch { vOld = null; }
      const tgt = b || res, had = 'mtf' in tgt, m0 = tgt.mtf;
      tgt.mtf = s;
      let r;
      try { r = o.apply(this, a); } finally { if (had) tgt.mtf = m0; else delete tgt.mtf; }
      try { if (r === '' && fin(vOld) && fin(res.cfd?.thr) && vOld < res.cfd.thr) res.ai = { ...(res.ai || {}), scx: 1 }; } catch { /* 꼬리표만 */ }
      return r;
    }
    const r = o.apply(this, a);
    try {
      if (r === 'lowconf' && fin(res.cfd?.thr)) {
        const inp = confInput(res), v2 = confOf({ ...inp, mtf: s }).v;
        if (fin(v2) && v2 >= res.cfd.thr) {
          const px0 = +res.pick?.ticker?.price, spr = +res.pick?.book?.spreadPct, hs = fin(spr) && spr > 0 ? spr / 2 : 0, pp = planPct(res, px0);
          if (px0 > 0 && pp) { const rows = abRows(), M = abMerge(rows, [{ at: Date.now(), m: res.market, k: 's', px: +(px0 * (1 + hs / 100)).toPrecision(8), rt: r3(rtOf(cfg, fin(spr) ? spr : 0)), sp: r3(pp.sp), tp: r3(pp.tp), t: 'lowconf', ...(hs > 0 ? { hs: r3(hs) } : {}) }]); if (M.n) putRows(M.rows); }
        }
      }
    } catch { /* 기록만 */ }
    return r;
  });
  // ×k 크기 (주문 직전 · 줄이기만) · 🚩 정찰 청산 칸
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (pd?.ai?.wm && !pd.wmDone) { const r = abShrink(pd, this.cfg); if (r) this.log?.(`⚖ ${pd.name || pd.market}: 가중 회의 점수 ×${pd.ai.wmk} → ${won(r.tot)}원 → ${won(r.krw)}원`, 'ACE'); } } catch { /* 크기 그대로 */ }
    const r = await o.apply(this, a);
    try { sxApply(this); } catch { /* 청산 칸 그대로 */ }
    return r;
  });
  wrap('v175Tick', function (o, a) { const r = o.apply(this, a); try { abTick(this, Date.now()); } catch { /* 기록만 */ } return r; });
}
// 🚩 B4 정찰 청산: ×0.3·×0.5 구제 매수 (⚖ wm · 🛎 mf) 보유 → 최대 25분 · 손절 0.5~0.8% · +0.4% 본전 (한 번만 · sx)
export function sxFix(pos) {
  if (!pos || pos.sx || !(pos.entry > 0)) return false;
  const tag = (pos.ai?.wm && +pos.ai.wmk <= 0.5) || pos.ai?.mf;
  if (!tag) return false;
  const sp0 = pos.initStop > 0 && pos.initStop < pos.entry ? (pos.entry - pos.initStop) / pos.entry * 100 : AB.sxHi, sp = sxSp(sp0);
  const st = pos.entry * (1 - sp / 100);
  pos.maxMin = Math.min(+pos.maxMin || 60, AB.sxMin);
  if (!(pos.checked || pos.beDone || pos.partialDone) && !(+pos.stop > st)) { pos.stop = st; pos.initStop = st; } // 🔧 검사: 손절선은 올리기(좁히기)만
  pos.beR = r3(AB.sxBe / sp);
  pos.sx = 1;
  return true;
}
export function sxApply(eng) {
  if (sxMode(eng?.cfg) === 'off') return 0;
  let n = 0;
  for (const p of eng?.st?.positions || []) if (p && p.scalp !== false && sxFix(p)) { n++; try { eng.ui?.say?.('WATCH', `🚩 ${p.name || p.market}: 정찰 매수라 짧게 (최대 ${AB.sxMin}분 · 손절 −${r2((p.entry - p.stop) / p.entry * 100)}% · +${AB.sxBe}% 에서 본전)`); } catch { /* 말만 */ } }
  if (n) { try { eng.save?.(); } catch { /* 저장만 */ } }
  return n;
}
export function abShrink(pd, cfg = {}) {
  if (!pd || !pd.ai?.wm || pd.wmDone) return null;
  pd.wmDone = 1;
  const k = clamp(+pd.ai.wmk || 1, 0.1, 1);
  const tot = Math.max((+pd.krw || 0) + (+pd.split?.rest || 0), +pd.dca?.S || 0);
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1);
  if (k >= 1 && u0 <= 1) return null; // 🔧 검사: ×1 도 키운 배수(🤝 조합 ×1.5 · 🗳 표 · 크기 배수)는 뺌 → 구제 매수는 평소 크기 위로 안 감
  let krw = Math.floor(tot * k / u0);
  if (krw < AB.minKRW) krw = Math.min(tot, AB.minKRW);
  if (!(krw > 0)) return null;
  delete pd.split; delete pd.dca;
  pd.krw = krw;
  pd.maxLossKRW = Math.round(krw * ((+pd.stopPct || 0) + rtOf(cfg)) / 100);
  return { krw, tot };
}
// 구제 매수용 회의 결과 (⚖ 꼬리표 · 다른 '더 사기' 꼬리표는 뗌 · 🛎 바닥과 같은 관문 넘김: needConf·🎚·늦음·배운 비용)
export function wmRes(r, k, { oc = false, W = null, now = Date.now() } = {}) {
  const { wait, extras, others, sizeX, extra, am, amK, amW, amP, acd, ad, adF, adX, forceProbe, mf, s4, dpz, ...x } = r;
  const { am: _a1, ad: _a2, adF: _a3, adX: _a4, mf: _a5, dp: _a6, dpk: _a7, ...ai0 } = r.ai || {}; // 🏅 v228.175 검토: 고득점 다인 통과 꼬리표(dp)도 뗌 (구제 크기 하나만)
  const { av, am: _c1, amS, ...ace0 } = r.ace || {};
  const sm = +r.guard?.size_multiplier;
  return { ...x, pick: { ...r.pick, seenAt: now }, decision: 'BUY', wm: 1, strong: false, ace: { ...ace0, decision: 'BUY' }, guard: { ...(r.guard || {}), approve: true, size_multiplier: k >= 1 ? Math.max(0.25, Math.min(1, sm > 0 ? sm : 1)) : 1 }, ai: { ...ai0, wm: 1, wmk: k, ...(oc ? { wmo: 1 } : {}), ...(fin(W) ? { wmw: W } : {}) }, ...(r.cfd && typeof r.cfd === 'object' ? { cfd: { ...r.cfd, ...(Array.isArray(r.cfd.cc) ? { cc: [...r.cfd.cc] } : {}) } } : {}) };
}
// 구제 매수를 해도 되나 → '' 면 됨
export function wmWhyNot(eng, now = Date.now(), st = abState()) {
  const cfg = eng?.cfg || {};
  if (!abLive(cfg, 'w', st, now)) return '그림자';
  if (cfg.mode === 'hand' || !(eng.autoOn || eng.scalpAuto)) return '자동 매수 아님';
  let ph = null; try { ph = eng.ph?.(); } catch { ph = null; }
  if (ph?.phase !== 'trade') return '근무 시간 아님';
  if (eng.busyFloor || eng.st?.pending || eng.buyN > 0) return '다른 주문 중';
  const bs = (Array.isArray(st.buys) ? st.buys : []).filter(b => (b.md || 'dry') === (cfg.mode || 'dry'));
  const lastB = bs.reduce((a, b) => Math.max(a, +b.at || 0), 0);
  const sc = abMode(cfg, 'w') === 'scout', gap = sc ? AB.scGapMs : AB.gapMs, dmx = sc ? AB.scDayMax : AB.dayMax; // 🚩 정찰 실전: 15분에 1번 · 하루 12번
  if (now - lastB < gap) return `${Math.round(gap / 60e3)}분에 1번`;
  if (bs.filter(b => kd(+b.at) === kd(now)).length >= dmx) return `오늘 ${dmx}번 다 씀`;
  return '';
}
// 구제 매수 후보로 써도 되나 (🛎 mfCand 와 같은 거름: 💪 압도적 합의 후보(샀든 막혔든) · 🐘 4시간 · ⭐ 추가 · 👔 조건 주문이 지켜봄 · 🔁 재회의 코인 · 회의 자료가 모자람 → 안 씀)
export function wmOk(r, eng = null) {
  if (!r || typeof r !== 'object' || r.s4 || r.bigIn || r.extra || r.mf || r.wm || r.ag || r.amW?.live) return false; // 🪙 v228.x 작게 사기 전환(ag) 후보는 ⚖ 정찰 구제가 다시 안 삼
  if (!r.pick?.ticker || !r.plan || !r.guard || !r.zen || !Array.isArray(r.debate) || !r.analysts) return false;
  if (eng && (r.market === eng.st?.reMeet?.market || r.market === eng.st?.pending?.market)) return false;
  return true;
}
// 구제 매수 뒤 같은 코인 작전·조건 주문 정리 (🛎 tryFloor · 💪 strong4 와 같은 방법 → ➕ 더 사기로 겹쳐 ×k 가 아니게 되지 않게)
export function wmClean(eng, res, m, now = Date.now()) {
  try { for (const r of [res, ...(Array.isArray(res?.others) ? res.others : [])]) if (r?.market === m) { delete r.acd; delete r.amW; } } catch { /* 표시만 */ }
  try { if (Array.isArray(eng.st?.waits)) { eng.st.waits = eng.st.waits.filter(w => w?.market !== m); eng.save?.(); } } catch { /* 작전은 그대로 */ }
  try { for (const o of [...(eng.amOn || [])]) if (o?.m === m && !o.done) eng.amEnd?.(o, 'floor', now); } catch { /* 기록만 */ }
  try { for (const o of [...(eng.acOn || [])]) if (o?.m === m && !o.done) eng.acEnd?.(o, 'floor', now); } catch { /* 기록만 */ }
  try { if (Array.isArray(eng.nmW)) eng.nmW = eng.nmW.filter(w => w?.m !== m); } catch { /* 기록만 */ }
}
const heldOf = eng => [...(eng?.st?.positions || []).map(p => p?.market), eng?.st?.pending?.market].filter(Boolean);
export async function abAfterMeet(eng, res, out, now = Date.now()) {
  const cfg = eng?.cfg || {};
  if (!res) return null;
  try { const D = abDays(); abCount(D, res, out, now); save(AB.day, D); } catch { /* 보기만 */ }
  const mode = cfg.mode || 'dry';
  let st = abState();
  let mb = null; try { mb = mbOf(jTrades(), eng.st?.positions || [], mode, now); st = putSt({ ...st, mb, since: +st.since > 0 ? st.since : now, ws: +eng.mfSince > 0 ? +eng.mfSince : 0 }); } catch { mb = null; }
  const bought = out === 'buy' || out === 'probe';
  const wOff = abMode(cfg, 'w') === 'off';
  const since = Math.max(+mb?.last || 0, +st.since || 0, +eng.mfSince || 0), idle = since > 0 ? (now - since) / 60e3 : 0;
  const oOn = abMode(cfg, 'o') !== 'off';
  let rows = [];
  try { rows = abMeetRows(res, out, cfg, { now, idleMin: oOn ? idle : 0, proven: provenSet(now), sc: abLive(cfg, 's', st), held: heldOf(eng) }); } catch { rows = []; }
  if (wOff) rows = rows.map(({ k, W, q, e, hv, so, ...r }) => r); // ⚙ 끔: 이유 줄만 (🔎 Top 3 는 그대로)
  // ⚖ 실전 구제: 자격 · HARD 아님 · 기대 > 0 · 가장 W 높은 하나 (기회비용으로만 닿은 줄은 ⏱ 실전일 때만)
  let took = null;
  const rOf = m => [res, ...(res.others || [])].find(x => x?.market === m);
  //  🚩 정찰 실전: 정찰 자격이 없는 보통 자리 후보도 (W ≥ 지금 정찰 문턱 · HARD 통과 · 하루 4건까지)
  const scOn = abMode(cfg, 'w') === 'scout' && abLive(cfg, 'w', st, now), neN = (Array.isArray(st.buys) ? st.buys : []).filter(b => b?.ne && (b.md || 'dry') === mode && kd(+b.at) === kd(now)).length;
  const cand = rows.filter(r => r.k && (r.e || (scOn && neN < AB.scNeDay)) && !r.hv && (r.k === 'w' || abLive(cfg, 'o', st, now)) && wmOk(rOf(r.m), eng)).sort((a, b) => b.W - a.W)[0] || null;
  if (cand && !bought && !wmWhyNot(eng, now, st)) {
    const r = [res, ...(res.others || [])].find(x => x?.market === cand.m);
    if (r && wmOk(r, eng) && !(st.buys || []).some(b => b?.m === cand.m && now - +b.at < AB.coinMs)) {
      const cap = abScout(cfg, 'w', st, now) || (cand.k === 'o' && abScout(cfg, 'o', st, now)) || !cand.e, q = cap ? Math.min(cand.q, AB.scK) : cand.q; // 🚩 증명 전엔 ×0.3 까지
      const res2 = wmRes(r, q, { oc: cand.k === 'o', W: cand.W, now }), nm = res2.name || res2.market;
      if (cap) try { eng.ui?.say?.('ACE', `🚩 정찰 ×${q} ${nm}: 가중 점수 ${cand.W} (승우 관망이어도 · ${cand.e ? '증명 전이라 작게' : '보통 자리라 늘 작게'}${cand.k === 'o' ? ` · ⏱ ${Math.floor(idle)}분 못 사서 문턱 ${ocThr(idle)}` : ''})`); } catch { /* 말만 */ }
      else try { eng.ui?.say?.('ACE', `⚖ ${nm}: 가중 회의 점수 ${cand.W} → ×${q} ${q < 1 ? '정찰 ' : ''}매수 (분석·다인·위원회·승우 무게 합 · 조심 관문만 넘김${cand.k === 'o' ? ` · ⏱ ${Math.floor(idle)}분 못 사서 문턱 ${ocThr(idle)}` : ''})`); } catch { /* 말만 */ }
      eng.busyFloor = true;
      try { eng.mfNc = 1; const pr = eng.propose(res2); eng.mfNc = 0; took = (await pr) || 'buy'; } catch (e) { eng.mfNc = 0; took = 'err'; try { eng.log?.(`⚖ ${nm}: 구제 매수 오류 ${e.message}`, 'GUARD'); } catch { /* 말만 */ } } finally { eng.busyFloor = false; }
      if (took === 'buy' || took === 'probe') { cand.b = 1; st = abState(); st.buys = [...(Array.isArray(st.buys) ? st.buys : []), { at: now, m: cand.m, md: mode, q, ...(cand.e ? {} : { ne: 1 }), ...(cap ? { sc: 1 } : {}) }].slice(-30); putSt(st); wmClean(eng, res, cand.m, now); }
      else try { eng.ui?.say?.('GUARD', `⚖ ${nm}: 구제 매수도 막는 관문에 걸려 안 삽니다 (${took})`); } catch { /* 말만 */ }
    }
  }
  try { const M = abMerge(abRows(), rows); if (M.n || took) putRows(M.rows, now); } catch { /* 기록만 */ }
  return took;
}
// 10분마다: 채점 · 증명 · 정찰 청산 칸
export function abTick(eng, now = Date.now()) {
  try { sxApply(eng); } catch { /* 칸만 */ }
  if (now - (eng.abAt || 0) < AB.tickMs) return null;
  eng.abAt = now;
  const T = jTrades();
  try { for (const t of abStep(eng.cfg || {}, { now, trades: T })) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } } } catch { /* 증명만 */ }
  memo = null;
  if (!eng?.api?.candles) return null;
  return abGrade(eng.api, now, { trades: T }).catch(() => 0);
}

// ── 🔎 요약 (서버 → 폰 · 숫자만 · ≤ 1.5KB) ─────────────────────────────
let memo = null;
export const abMemoReset = () => { memo = null; };
const ratio = v => (Array.isArray(v) && v[0] + v[1] > 0 ? Math.round(v[0] / (v[0] + v[1]) * 100) : null);
export function abSum(cfg = {}, now = Date.now(), o = {}) {
  if (!o.fresh && memo && now - memo.at < AB.memoMs && memo.at <= now) return memo.v;
  const days = o.days || abDays(), d = kd(now), B = days[d] || emptyDay(d), st = o.st || abState(), rows = o.rows || abRows(), T = Array.isArray(o.trades) ? o.trades : jTrades();
  const ks = Object.keys(days).filter(k => k !== d).sort().slice(-7);
  const st7 = {}; for (const k of ks) for (const s of STAFF) { const v = days[k]?.st?.[s]; if (Array.isArray(v)) { const w = st7[s] || [0, 0]; w[0] += +v[0] || 0; w[1] += +v[1] || 0; st7[s] = w; } }
  const cm = capRead(now, cfg, 'm'), cw = capRead(now, cfg, 'w');
  // 거절 이유 Top 3 (7일 · 채점된 '샀다면' 20·60분 평균)
  const R = rows.filter(r => r.t && r.k !== 's' && now - r.at <= 7 * 86400e3), cnt = {};
  for (const r of R) (cnt[r.t] ||= []).push(r);
  const top = Object.entries(cnt).sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(([t, xs]) => { const g = xs.filter(r => Array.isArray(r.g)); return [t, xs.length, g.length, g.length ? r2(g.reduce((a, r) => a + r.g[0], 0) / g.length) : null, g.length ? r2(g.reduce((a, r) => a + r.g[1], 0) / g.length) : null]; });
  const parts = {};
  for (const k of AB_PARTS) {
    const P = partOf(st, k), S = stat(shadowVals(rows, k, P.from || 0)), md = cfg.mode || 'dry';
    const ph = abPhase(cfg, k, st, now), sc = abMode(cfg, k) === 'scout'; // 🚩 정찰: 정찰 시작(sa) 뒤 실전 거래 · 3 = 정찰 실전 (증명 전)
    const L = T.filter(t => t && !t.gone && fin(+t.pct) && (t.mode || 'dry') === md && liveTag(k)(t) && (Date.parse(t.opened || t.at) || 0) >= (sc ? +P.sa || 0 : +P.at || 0)).map(t => +t.pct), lv = ph === 'live' || ph === 'scout';
    parts[k] = [ph === 'off' ? 0 : ph === 'scout' ? 3 : ph === 'live' ? 2 : 1, S.n, S.m, S.t, lv ? L.length : 0, lv && L.length ? r2(L.reduce((a, b) => a + b, 0)) : null];
  }
  const sx = T.filter(t => t && !t.gone && fin(+t.pct) && ((t.ai?.wm && +t.ai.wmk <= 0.5) || t.ai?.mf)).slice(-20).map(t => +t.pct);
  const v = {
    m: B.m || 0, sg: B.sg || 0, pre: { ...B.pre }, post: { ...B.post }, rej: Object.entries(B.rej || {}).sort((a, b) => b[1] - a[1]).slice(0, 4),
    cap: [cm.n, fin(cm.max) ? cm.max : 0, fin(cm.at) ? cm.at : 0, cw.n, cw.max, fin(cw.at) ? cw.at : 0],
    st: Object.fromEntries(STAFF.map(s => [s, [ratio(B.st?.[s]), ratio(st7[s])]])), top, parts,
    sx: [sxMode(cfg) === 'live' ? 1 : 0, sx.length, sx.length ? r2(sx.reduce((a, b) => a + b, 0) / sx.length) : null],
    ...(fin(+st.mb?.last) && st.mb.last > 0 ? { ago: Math.max(0, Math.floor((now - st.mb.last) / 60e3)) } : {}), mb: st.mb?.d === d ? +st.mb.n || 0 : 0,
  };
  memo = { at: now, v };
  return v;
}
// 폰에서 받은 값 다듬기
export function abIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  const ob = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => /^[a-z_]{2,16}$/.test(k)).slice(0, 16).map(([k, v]) => [k, c(v)]));
  const parts = {}; for (const k of AB_PARTS) { const p = Array.isArray(x.parts?.[k]) ? x.parts[k] : []; parts[k] = [c(p[0]) % 4, c(p[1]), nn(p[2]), nn(p[3]), c(p[4]), nn(p[5])]; }
  return {
    m: c(x.m), sg: c(x.sg), pre: ob(x.pre), post: ob(x.post), rej: (Array.isArray(x.rej) ? x.rej : []).filter(r => Array.isArray(r) && /^[a-z_]{2,16}$/.test(r[0])).slice(0, 4).map(r => [r[0], c(r[1])]),
    cap: (Array.isArray(x.cap) ? x.cap : []).slice(0, 6).map(c), st: Object.fromEntries(STAFF.map(s => [s, (Array.isArray(x.st?.[s]) ? x.st[s] : []).slice(0, 2).map(nn)])),
    top: (Array.isArray(x.top) ? x.top : []).filter(r => Array.isArray(r) && /^[a-z_]{2,16}$/.test(r[0])).slice(0, 3).map(r => [r[0], c(r[1]), c(r[2]), nn(r[3]), nn(r[4])]),
    parts, sx: (Array.isArray(x.sx) ? x.sx : []).slice(0, 3).map((v, i) => (i < 2 ? c(v) : nn(v))), ...(fin(+x.ago) ? { ago: c(x.ago) } : {}), mb: c(x.mb),
  };
}
const ko = t => TAG_KO[t] || t;
const PH_KO = ['꺼짐', '그림자', '실전', '정찰 실전'];
// 🛎 깔때기 카드에 붙는 한 줄 (승우 앞/뒤)
export function abFunnel(x) {
  if (!x) return '';
  const pre = Object.values(x.pre || {}).reduce((a, b) => a + b, 0), post = Object.values(x.post || {}).reduce((a, b) => a + b, 0);
  return `🔎 승우 앞에서 멈춤 ${pre} · 승우 뒤 ${post} (매수 ${x.post?.buy || 0}) · ⭐ 압도적 길 ${x.sg}`;
}
export function abLines(x) {
  if (!x) return [];
  const P = x.pre || {}, Q = x.post || {}, cap = x.cap || [];
  const t = at => (at > 0 ? hm(at) : '');
  const out = [
    `오늘 회의 ${x.m}번 · 회의 매수 ${x.mb}건${fin(x.ago) ? ` · 마지막 ${x.ago}분 전` : ''} · ⭐ 압도적 길 ${x.sg}번`,
    `승우 앞: 점수 미달 ${P.weak || 0} · 🔮 ${P.orc || 0} · 🧑‍⚖️ 한도 ${P.zocap || 0} (${cap[0] ?? 0}${cap[1] ? `/${cap[1]}` : "번 · 한도 없음"}${cap[2] ? ` · ${t(cap[2])} 다 씀` : ''}) · 🔍 감사 ${P.insp || 0} · 📝 다인 관망 ${P.zen || 0} · 🧱 코드 바닥(R:R) ${P.floor || 0} · 🛡 위원회 ${P.risk || 0}`,
    `승우 뒤: 기각 ${Q.rej || 0}${x.rej?.length ? ` (${x.rej.map(([k, n]) => `${ko(k)} ${n}`).join(' · ')})` : ''} · 기준 미달 ${Q.bar || 0} · 확신 기준 ${Q.conf || 0} · 🎚 확신도 ${Q.lowconf || 0} · 💸 수수료 ${Q.fee || 0} · 기타 ${Q.etc || 0} · 매수 ${Q.buy || 0}`,
    `승우 결재: 회의 ${cap[0] ?? 0}${cap[1] ? `/${cap[1]}` : "번 · 한도 없음"}${cap[2] ? ` (${t(cap[2])} 다 씀)` : ''} · 작전 ${cap[3] ?? 0}/${cap[4] ?? 0}${cap[5] ? ` (${t(cap[5])} 다 씀)` : ''}`,
    `찬성률 오늘/7일: ${STAFF.map(s => `${STAFF_KO[s]} ${x.st?.[s]?.[0] ?? '—'}/${x.st?.[s]?.[1] ?? '—'}%`).join(' · ')}`,
    x.top?.length ? `거절 이유 Top 3 (7일 · 샀다면 20분/60분 · 비용 뺌): ${x.top.map(([k, n, g, a, b]) => `${ko(k)} ${n}건${g ? ` ${sg(a)}/${sg(b)}%` : ' (채점 전)'}`).join(' · ')}` : '거절 이유: 아직 기록 없음',
    `B안: ${AB_PARTS.map(k => { const p = x.parts?.[k] || []; return p[0] === 3 ? `${AB_KO[k]} 정찰 실전 (${k === 's' ? '' : `×${AB.scK} · `}증명 ${Math.min(p[4] || 0, AB.proofN)}/${AB.proofN}${p[4] ? ` · 합 ${sg(p[5])}%` : ''})` : `${AB_KO[k]} ${PH_KO[p[0] ?? 1]} (그림자 ${p[1] || 0}건${fin(p[2]) ? ` ${sg(p[2])}% t ${p[3]}` : ''}${p[0] === 2 ? ` · 실전 ${p[4]}건 합 ${sg(p[5])}%` : ''})`; }).join(' · ')}`,
    `🚩 정찰 청산 (${AB.sxMin}분 · 손절 ${AB.sxLo}~${AB.sxHi}% · +${AB.sxBe}% 본전): ${x.sx?.[0] ? '실전' : '꺼짐'} · 최근 ${x.sx?.[1] || 0}건${fin(x.sx?.[2]) ? ` 평균 ${sg(x.sx[2])}%` : ''}`,
  ];
  return out;
}
export const AB_RULE = `회의 후보가 어디서 멈췄는지 승우 앞(점수·🔮·한도·감사·다인·코드 바닥·위원회)과 뒤(기각·기준·확신도·수수료·매수)로 나눠 셉니다. B안은 그림자로 먼저 '샀다면' 20·60분(비용 뺌)을 채점해 ${AB.proofN}건↑ 평균 + t > ${AB.proofT} (또는 48시간·${AB.fastN}건↑ 평균 +) 이면 실전, 실전 뒤 ${AB.revN}건 합 < ${AB.revSum}% 또는 ${AB.revM}건 평균 < 0 이면 그림자로 돌아갑니다. 🚩 정찰 실전(기본)은 바로 실전이되 증명 전엔 ×${AB.scK} · ${AB.scGapMs / 60e3}분에 1번 · 하루 ${AB.scDayMax}번 (보통 자리 ${AB.scNeDay}번) · 최근 ${AB.revN}건 합 < ${AB.revSum}% 면 3일 그림자.`;
export function abCard(x) {
  if (!x) return '<p class="empty">아직 기록이 없어요.</p>';
  return abLines(x).map(l => `<p class="note">${esc(l)}</p>`).join('') + `<p class="note">${esc(AB_RULE)}</p>`;
}
