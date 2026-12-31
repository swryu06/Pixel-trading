// 🟠 v228.43 쉼 시간엔 절반 크기로 사기 · 🏜 가뭄 모드 (대표님 "매수 횟수" · 코드 · AI 0원)
//  ① 🟠 부드러운 쉼 (⚙ softGate 'auto' | 'off' · 기본 자동): 아래 '쉼'이 막는 유일한 이유면 막지 않고 ×0.5 로 삼
//     🕒 시간대 쉼(hour · v173) · 📅 경제 일정(econ · v175) · 🌏 김프 급등 벌점(kimp · v175 후보에서 빼던 것 → 뒤로 보내고 ×0.5) · 😴 코인 3일 쉼(rest · v228.31 🧪 맛보기가 이미 ×0.5 · 하루 2번 → 그대로 씀 · 셈만 같이)
//     다른 배수와 곱함 · 늘 평소 크기 이하 (빗썸 최소 5천 원) · 보유 꼬리표 pos.soft → 일지 trade.soft · 말: '🟠 쉼 시간이지만 절반 크기로 (이유)'
//     안 바뀌는 것 (그대로 막음): 손절 · 하루 손실 한도 · 새 매수 멈춤 · 브레이커 · 동시 보유 수 · 하루 매수 횟수 · 손절 뒤 쉼 · 🛡 보호 장치 · 빗썸 이상 · 유의·경고 코인 · 묵은 자료 · 현금
//     자동 되돌림: 그 종류 쉼 매수 최근 20번(10번↑) 실현 손익 합계 < 0 원 → 그 종류는 3일 예전처럼 막음 (한 번 말함) · 😴 코인 쉼은 🧪 맛보기 되돌림(최근 10번 합계 < 0 → 3일) 그대로
//  ② 🏜 가뭄 모드 (⚙ drought 'auto' | 'off' · 기본 자동): 실전 · 근무 중 · 새 매수 멈춤 아님 · 엔진 켜짐인데 2시간 새 매수(모든 길) 0번이면
//     회의 통과 기준(점수 · 기본 1 / 1.5 / 2점)을 30분마다 0.1점씩 낮춤 (최대 3단계 −0.3 · 절대 0.7점 밑으로 안 감) · 아무 실전 매수나 → 바로 원래대로
//     낮춘 기준으로만 통과한 후보는 비용 뺀 기대 수익(ev)이 있으면 > 0 이어야 함 · 🛑 브레이크 걸린 분위기 · 🌫 회색 구간 · 🎲 · 🎯 · 🏆 · 🤝 가점 · ⭐ 고득점은 원래 기준
//     안 바뀌는 것: 리스크 팀·승우 거절 · 다인 거부 · 확신도 기준 · 손절·크기 안전 (점수 기준만)
//     꼬리표 trade.drought = 단계 · 자동 끄기: 가뭄 매수 최근 15번(8번↑) 합계 < 0 원 → 3일 끔 (한 번 말함)
//  📋 장치 현황판 두 줄 · ☁️ 서버 모드: stSlice 'sg' → 폰 viewer (st.sgView)
import { load, save, keyVer } from './store.js';
import { hourPause } from './hourgate.js';
import { macroNow } from './macro.js';
import { trades as jTrades } from './journal.js';

export const SG = Object.freeze({ key: 'softGate', k: 0.5, minKrw: 5000, last: 20, minN: 10, offDays: 3, kpMs: 20 * 60e3, pendMs: 60 * 60e3, tickMs: 5 * 60e3, types: Object.freeze(['hour', 'econ', 'kimp', 'rest']) });
export const DR = Object.freeze({ startMs: 2 * 3600e3, stepMs: 30 * 60e3, step: 0.1, maxSteps: 3, absMin: 0.7, last: 15, minN: 8, offDays: 3, gapMs: 45 * 60e3, obsMs: 30e3 });
export const SOFT_KO = Object.freeze({ hour: '🕒 나쁜 시간대', econ: '📅 경제 일정', kimp: '🌏 김프 급등', rest: '😴 코인 쉼' });
export const sgMode = cfg => (cfg?.softGate === 'off' ? 'off' : 'auto');
export const drMode = cfg => (cfg?.drought === 'off' ? 'off' : 'auto');
const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100;
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const openedMs = t => Date.parse(t?.opened || t?.at) || 0;

// ── 상태 ('softGate' · 💾 LEVER_KEYS) { off: {종류: 끝}, offAt: {종류: 때}, drOff, drOffAt, dr: { since, seen, steps } }
export function sgLoad() { try { const v = load(SG.key, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } }
export function sgSave(v) { try { save(SG.key, v); } catch { /* 다음에 다시 */ } memo = { k: null, v: null }; return v; }
let memo = { k: null, v: null };
const sgNow = now => { const k = `${Math.floor(now / 60e3)}|${keyVer(SG.key)}`; if (memo.k !== k) memo = { k, v: sgLoad() }; return memo.v; }; // 1초 판단이 매번 저장소를 읽지 않게

// 이 종류 쉼을 ×0.5 로 풀어도 되나 (⚙ 자동 · 직접 주문 아님 · 자동 되돌림으로 막힌 중 아님)
export function softOk(cfg, type, now = Date.now(), v = sgNow(now)) {
  if (sgMode(cfg) !== 'auto' || cfg?.mode === 'hand' || !SG.types.includes(type)) return false;
  return !(+v?.off?.[type] > now);
}
// 주문 금액: 쉼 종류가 하나라도 있으면 ×0.5 (빗썸 최소 5천 원 · 평소보다 크게는 절대 안 함)
export function softSize(krw, types = []) {
  if (!(krw > 0) || !types?.length) return krw;
  return Math.min(krw, Math.max(SG.minKrw, Math.floor(krw * SG.k)));
}
// 거래의 쉼 종류 (😴 코인 쉼 = 🧪 데스크 맛보기 ai.rp)
export const softOf = t => [...new Set([...(Array.isArray(t?.soft) ? t.soft.filter(x => SG.types.includes(x)) : []), ...(t?.ai?.rp && t.ai.lane === 'desk' ? ['rest'] : [])])];

// 자동 되돌림 (순수 · 5분마다): 종류마다 끈 뒤 쉼 매수 최근 20번 (10번↑) 손익 합계 < 0 → 3일 막음 · 😴 는 🧪 맛보기 되돌림이 맡음
export function softRevert(trades = [], v = {}, now = Date.now(), mode = null) {
  const says = []; let ch = false;
  for (const ty of SG.types) {
    if (ty === 'rest' || +v.off?.[ty] > now) continue;
    const since = +v.offAt?.[ty] || 0;
    const T = trades.filter(t => t && !t.gone && fin(t.pnl) && (!mode || t.mode === mode) && Array.isArray(t.soft) && t.soft.includes(ty) && openedMs(t) > since).sort((a, b) => openedMs(a) - openedMs(b)).slice(-SG.last);
    if (T.length < SG.minN) continue;
    const sum = Math.round(T.reduce((s, t) => s + t.pnl, 0));
    if (sum < 0) {
      (v.off ||= {})[ty] = now + SG.offDays * 86400e3; (v.offAt ||= {})[ty] = now; ch = true;
      says.push(`🟠 ${SOFT_KO[ty]} 절반 매수 최근 ${T.length}번 합계 ${sum.toLocaleString()}원 → ${SG.offDays}일 예전처럼 쉼 (자동 되돌림)`);
    }
  }
  return { v, says, ch };
}

// ── 🏜 가뭄 ──────────────────────────────────────────────────────────────
// 단계 (순수): since 부터 2시간 → 1단계 · 그 뒤 30분마다 +1 · 최대 3
export const drySteps = (gap) => (fin(gap) && gap >= DR.startMs ? Math.min(DR.maxSteps, 1 + Math.floor((gap - DR.startMs) / DR.stepMs)) : 0);
// 한 번 보기 (순수): ok = 실전·켜짐·근무 중·멈춤 아님·⚙ 자동·자동 끔 아님 · lastBuy = 마지막 실전 매수 시각
//  안 되면 시계를 지금으로 · 45분 넘게 못 봤으면(엔진 꺼짐·앱 닫힘) 지금부터 다시 셈 · 실전 매수가 있으면 그때부터
export function dryStep(s0, { now = Date.now(), ok = false, lastBuy = 0 } = {}) {
  const s = { since: null, seen: null, steps: 0, ...(s0 && typeof s0 === 'object' ? s0 : {}) };
  if (!ok) return { s: { since: now, seen: now, steps: 0 }, steps: 0 };
  if (!fin(s.since) || !fin(s.seen) || now - s.seen > DR.gapMs || s.since > now) s.since = now;
  if (fin(lastBuy) && lastBuy > s.since && lastBuy <= now) s.since = lastBuy;
  s.seen = now; s.steps = drySteps(now - s.since);
  return { s, steps: s.steps };
}
// 낮춘 기준 (순수): 원래 기준 − 0.1 × 단계 · 바닥 = 원래 −0.3 · 절대 0.7 · 원래보다 높아지지 않음
export function dryNeed(needN, steps = 0) {
  if (!fin(needN) || !(steps > 0)) return needN;
  return Math.min(needN, Math.max(DR.absMin, r2(needN - DR.step * Math.min(DR.maxSteps, steps))));
}
// 자동 끄기 (순수): 끈 뒤 가뭄 매수(trade.drought) 최근 15번 (8번↑) 손익 합계 < 0 → 3일 끔
export function dryRevert(trades = [], v = {}, now = Date.now()) {
  if (+v.drOff > now) return { v, say: '', ch: false };
  const since = +v.drOffAt || 0;
  const T = trades.filter(t => t && !t.gone && fin(t.pnl) && t.mode === 'live' && t.drought > 0 && openedMs(t) > since).sort((a, b) => openedMs(a) - openedMs(b)).slice(-DR.last);
  if (T.length < DR.minN) return { v, say: '', ch: false };
  const sum = Math.round(T.reduce((s, t) => s + t.pnl, 0));
  if (sum >= 0) return { v, say: '', ch: false };
  v.drOff = now + DR.offDays * 86400e3; v.drOffAt = now; if (v.dr) v.dr.steps = 0;
  return { v, say: `🏜 가뭄 모드 매수 최근 ${T.length}번 합계 ${sum.toLocaleString()}원 → 가뭄 모드 ${DR.offDays}일 끔 (자동 되돌림 · 기준 원래대로)`, ch: true };
}
// 마지막 실전 매수 시각 (보유 + 일지)
export function lastLiveBuy(positions = [], trades = []) {
  let t = 0;
  for (const p of positions || []) if (p && p.mode === 'live' && +p.openedAt > t) t = +p.openedAt;
  for (const x of trades || []) if (x && x.mode === 'live') { const o = openedMs(x); if (o > t) t = o; }
  return t;
}

// ── 📋 요약 (보드 · ☁️ 서버 → 폰) ─────────────────────────────────────────
export function softSum(cfg = {}, { positions = [], trades = [], v = sgLoad(), dr = null, now = Date.now() } = {}) {
  const day = kstDay(now), md = cfg.mode;
  const mine = trades.filter(t => t && !t.gone && fin(t.pnl) && (!md || t.mode === md) && softOf(t).length).sort((a, b) => openedMs(a) - openedMs(b));
  const nT = mine.filter(t => kstDay(openedMs(t)) === day).length + (positions || []).filter(p => p && (p.soft?.length || p.ai?.rp) && kstDay(+p.openedAt || 0) === day).length;
  const last = mine.slice(-SG.last), sum = Math.round(last.reduce((s, t) => s + t.pnl, 0));
  const off = SG.types.filter(ty => +v.off?.[ty] > now);
  const d = dr || v.dr || {};
  const lb = lastLiveBuy(positions, trades);
  return {
    s: { on: sgMode(cfg) === 'auto' && cfg.mode !== 'hand', n: nT, k: last.length, sum, off },
    d: { on: drMode(cfg) === 'auto', live: cfg.mode === 'live', steps: +d.steps || 0, sub: r2(DR.step * (+d.steps || 0)), last: lb || 0, ...(+v.drOff > now ? { off: +v.drOff } : {}) },
  };
}
// 서버 → 폰 값 다듬기 (모르는 모양이면 null)
export function sgIn(x) {
  if (!x || typeof x !== 'object' || !x.s || !x.d) return null;
  const n = v => (fin(+v) ? +v : 0);
  return { s: { on: !!x.s.on, n: Math.max(0, Math.round(n(x.s.n))), k: Math.max(0, Math.round(n(x.s.k))), sum: Math.round(n(x.s.sum)), off: (Array.isArray(x.s.off) ? x.s.off : []).filter(t => SG.types.includes(t)) },
    d: { on: !!x.d.on, live: !!x.d.live, steps: Math.max(0, Math.min(DR.maxSteps, Math.round(n(x.d.steps)))), sub: r2(Math.max(0, n(x.d.sub))), last: Math.max(0, n(x.d.last)), ...(n(x.d.off) > 0 ? { off: n(x.d.off) } : {}) } };
}
const escD = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const sg = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString()}`;
export function sgLines(x, now = Date.now()) {
  if (!x) return [];
  const s = x.s, d = x.d;
  const l1 = `🟠 쉼 절반 매수 오늘 ${s.n}건 · 최근 합계 ${s.k ? `${sg(s.sum)}원 (${s.k}번)` : '—'}${s.on ? '' : ' (⚙ 끔)'}${s.off.length ? ` · 자동 되돌림: ${s.off.map(t => SOFT_KO[t]).join('·')}` : ''}`;
  const h = d.last > 0 ? `${r2(Math.max(0, now - d.last) / 3600e3).toFixed(1)}시간 전` : '없음';
  const l2 = `🏜 가뭄 모드: ${!d.on ? '⚙ 끔' : d.off ? `자동 끔 (${kstDay(d.off).slice(5)}까지)` : !d.live ? '실전에서만' : `지금 ${d.steps}단계 (기준 −${d.sub})`} · 마지막 매수 ${h}`;
  return [l1, l2];
}
export function sgHtml(x, now = Date.now(), esc = escD) {
  const ls = sgLines(x, now); if (!ls.length) return '';
  return `<div class="card-sub"><b>🟠🏜 매수 횟수 늘리기 (v228.43)</b><ul>${ls.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
}

// 가뭄 시계를 멈추는 단단한 관문 (엔진 · 이유 문자열 | '')
export function dryHard(E, now = Date.now()) {
  try {
    const o = E.orderNo?.('', { autoN: 1 }) || ''; if (o) return o; // autoN: 다음 한 번을 살 수 있나 (오토 한도)
    if (E.st?.day?.blocked) return String(E.st.day.blocked);
    if (['constrained', 'stopped'].includes(E.brakeLevel)) return '브레이커';
    if (E.down) return '빗썸 이상';
    const mx = +E.cfg?.maxOpen, n = new Set((typeof E.openAll === 'function' ? E.openAll() : E.st?.positions || []).filter(p => p && p.market).map(p => p.market)).size; // 코인 수 (같은 코인 두 몫은 한 자리)
    if (mx > 0 && n >= mx) return '동시 보유 꽉 참';
    if (hourPause(E.cfg, now) && !E.softLet?.('hour', now)) return '🕒 시간대 쉼';
    if (macroNow(E.cfg, now) && !E.softLet?.('econ', now)) return '📅 경제 일정 쉼';
    return '';
  } catch { return '확인 실패'; }
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  // block · 데스크 · 즉시 회의가 묻는 곳 (hourPaused · macroBlock): true 면 그 쉼은 막지 않음 (다른 관문은 그대로 · 주문 때 ×0.5)
  softLet(type, now = Date.now()) { try { return softOk(this.cfg, type, now); } catch { return false; } },
  // 지금 이 코인에 걸린 쉼 (주문 때 · 😴 는 데스크 맛보기가 따로 ×0.5)
  softTypes(m, now = Date.now()) {
    const out = [];
    try { if (hourPause(this.cfg, now) && this.softLet('hour', now)) out.push('hour'); } catch { /* 없음 */ }
    try { if (macroNow(this.cfg, now) && this.softLet('econ', now)) out.push('econ'); } catch { /* 없음 */ }
    try { if (+this.kpSoftM?.[m] > now && this.softLet('kimp', now)) out.push('kimp'); } catch { /* 없음 */ }
    return out;
  },
  // 주문 금액 (broker.buy 앞 · 🌊 brdKrw 다음): 쉼이면 ×0.5 · 꼬리표는 새 보유가 생기면 붙임
  softKrw(m, krw, plan = {}, now = Date.now()) {
    try {
      if (!(krw > 0) || this.cfg?.mode === 'hand') return krw;
      const held = plan?.posId ? (this.st?.positions || []).find(p => p.id === plan.posId && p.market === m) : null;
      // 🔧 v228.43 검사 ⑤: 가진 코인 더 사기(➕·✂ 나머지 반·🐘 추가)는 쉼이 막던 길이 아님 → 지금 쉼은 안 봄 · 쉼에 산 보유만 ×0.5 그대로
      const types = held ? [...new Set((Array.isArray(held.soft) ? held.soft : []).filter(t => t !== 'rest' && SG.types.includes(t)))] : this.softTypes(m, now);
      // 🔧 v228.43 검사 ④: 🏜 꼬리표는 이 결재(propose) 동안만 (30분 엔진 변수 아님)
      const dry = !held && this.sgDry?.m === m ? this.sgDry.steps : 0;
      if (!held) { const pend = (this.sgPend || []).filter(x => now - x.at <= SG.pendMs && x.m !== m); this.sgPend = types.length || dry ? [...pend, { m, at: now, soft: types, ...(dry ? { dry } : {}) }] : pend; } // 꼬리표 없는 새 주문은 그 코인의 옛 꼬리표를 지움
      if (!types.length) return krw;
      const k = softSize(krw, types);
      this.ui?.say?.('GUARD', `🟠 ${held?.name || m.replace('KRW-', '')}: 쉼 시간이지만 절반 크기로 (${types.map(t => SOFT_KO[t]).join(' · ')}) → ${k.toLocaleString()}원`);
      return k;
    } catch { return krw; }
  },
  // 새 보유에 꼬리표 (주문 때 남긴 것 · 같은 코인 · 주문 뒤 생긴 보유만)
  softStamp(now = Date.now()) {
    const ps = this.st?.positions || [], pend = (this.sgPend || []).filter(x => now - x.at <= SG.pendMs);
    if (!pend.length) { this.sgPend = pend; return; }
    const left = [];
    for (const x of pend) {
      const p = ps.find(q => q && q.market === x.m && q.mode !== 'hand' && +q.openedAt >= x.at - 5e3 && !q.sgStamp);
      if (!p) { left.push(x); continue; }
      p.sgStamp = 1;
      if (x.soft?.length) p.soft = [...new Set([...(Array.isArray(p.soft) ? p.soft : []), ...x.soft])];
      if (x.dry > 0) p.dry = x.dry;
    }
    this.sgPend = left;
  },
  // 일지 꼬리표 (engine close 의 exitMeas 에 덧붙임)
  softTrade(pos) {
    try { this.softStamp(); } catch { /* 그대로 */ }
    return { ...(Array.isArray(pos?.soft) && pos.soft.length ? { soft: pos.soft.slice(0, 4) } : {}), ...(pos?.dry > 0 ? { drought: pos.dry } : {}) };
  },
  // 🏜 지금 가뭄 단계 보기 (틱마다 · 30초에 한 번)
  dryOk(now = Date.now()) {
    try {
      if (drMode(this.cfg) !== 'auto' || this.cfg?.mode !== 'live' || this.st?.kill || !this.timer || this.roOn) return false;
      if (+sgNow(now).drOff > now) return false;
      if (this.ph?.().phase !== 'trade') return false;
      // 🔧 v228.43 검사 ②: 단단한 관문이 막아 어차피 못 사는 동안은 가뭄으로 안 셈 (풀리자마자 낮춘 기준으로 시작하지 않게)
      //  새 매수 멈춤 · 브레이커 · 빗썸 이상 · 하루 손실 한도 · 오토 한도 (orderNo) · 동시 보유 꽉 참 · 🕒📅 쉼이 아직 그대로 막는 중
      if (dryHard(this, now)) return false;
      return true;
    } catch { return false; }
  },
  dryObs(now = Date.now(), force = false) {
    if (!force && this.drAt && now - this.drAt < DR.obsMs) return this.drS?.steps || 0;
    this.drAt = now;
    const ok = this.dryOk(now), v = sgLoad(), s0 = this.drS || v.dr || null;
    let tr = []; try { tr = ok ? jTrades() : []; } catch { tr = []; }
    const prev = +(s0?.steps || 0);
    const r = dryStep(s0, { now, ok, lastBuy: ok ? lastLiveBuy(this.st?.positions, tr) : 0 });
    this.drS = r.s;
    // 저장은 바뀔 때 · 10분에 한 번만 (동기화 줄이기 · 앱을 다시 켜도 45분 안이면 이어 셈)
    if (!v.dr || (ok && v.dr.since !== r.s.since) || v.dr.steps !== r.s.steps || now - (+v.dr.seen || 0) > 10 * 60e3) { v.dr = r.s; sgSave(v); }
    if (r.steps > prev) this.ui?.say?.('ACE', `🏜 가뭄 모드: ${r2((now - r.s.since) / 3600e3).toFixed(1)}시간 새 매수 없음 → 회의 통과 기준 −${r2(DR.step * r.steps)}점 (${r.steps}단계 · 최대 −${r2(DR.step * DR.maxSteps)} · 리스크 팀·다인·손절·크기 안전은 그대로)`);
    else if (prev > 0 && r.steps === 0 && ok) this.ui?.say?.('ACE', '🏜 실전 매수가 생겨 가뭄 모드 끝 → 회의 통과 기준 원래대로');
    return r.steps;
  },
  // 회의 자료 (meetCtx): 단계가 있으면 { steps, sub }
  dryCtx(now = Date.now()) { try { const n = this.dryObs(now, true); return n > 0 ? { steps: n, sub: r2(DR.step * n) } : null; } catch { return null; } },
  // 5분마다: 자동 되돌림 · 꼬리표 · 가뭄 보기
  sgTick(now = Date.now()) {
    try { this.softStamp(now); } catch { /* 다음 */ }
    try { this.dryObs(now); } catch { /* 다음 */ }
    if (this.sgAt && now - this.sgAt < SG.tickMs) return;
    this.sgAt = now;
    let tr = []; try { tr = jTrades(); } catch { return; }
    const v = sgLoad(), a = softRevert(tr, v, now, this.cfg?.mode), b = dryRevert(tr, a.v, now);
    if (a.ch || b.ch) sgSave(b.v);
    for (const t of [...a.says, ...(b.say ? [b.say] : [])]) this.ui?.say?.('GUARD', t);
  },
  // ☁️ 📋 요약 (5초 기억)
  softSum(now = Date.now(), trades = null) {
    if (this.sgSumC && now - this.sgSumC.at < 5e3 && now >= this.sgSumC.at) return this.sgSumC.v;
    let tr = trades; if (!Array.isArray(tr)) { try { tr = jTrades(); } catch { tr = []; } }
    const v = softSum(this.cfg || {}, { positions: this.st?.positions || [], trades: tr, now, dr: this.drS || null });
    this.sgSumC = { at: now, v }; return v;
  },
};

// 🏜 이 결재가 가뭄 기준으로만 통과했나 → 단계 (0 = 아님) · 회의 결과 res.dry 또는 대기 작전 w.dry
export function dryOf(res, w = null) {
  if (res?.dry) {
    const b = res.board?.find(x => x.market === res.market), lo = fin(res.dry.need) ? res.dry.need : -Infinity;
    return b && fin(b.total) && b.total < res.dry.needN && b.total >= lo - 1e-9 ? +res.dry.steps || 0 : 0;
  }
  return w && w.market === res?.market && +w.dry?.steps > 0 ? +w.dry.steps : 0;
}
// 🔧 v228.43 검사 ③: 가뭄 기준으로만 통과한 후보는 비용 뺀 기대 수익 > 0 이어야 함 (🎯 ev 없으면 시완 sim.mc.ev · 둘 다 없으면 안 됨)
export const dryEv = (ev, simEv) => (fin(ev) ? ev : fin(simEv) ? simEv : null);
export const dryEvOk = (ev, simEv) => { const e = dryEv(ev, simEv); return fin(e) && e > 0; };
// 대기 작전에 실을 🏜 (회의 결과 out · 작전 코인 점수가 가뭄 기준으로만 통과했을 때만)
export function dryForWait(out, tot) {
  const d = out?.dry; if (!d || !fin(tot) || !(d.steps > 0)) return null;
  return tot < d.needN && tot >= (fin(d.need) ? d.need : -Infinity) - 1e-9 ? { steps: d.steps, needN: d.needN } : null;
}

// 엔진에 붙임 (engine.js 맨 끝 · 위 본문은 그대로): 🌊 주문 금액 뒤 ×0.5 · 회의 자료 🏜 · ⭐ 고득점은 원래 기준 · 결재 후보가 가뭄 기준으로만 통과했나 · 일지 꼬리표 · 틱
export function installSoft(Engine) {
  const P = Engine.prototype;
  Object.assign(P, methods);
  const b0 = P.brdKrw; P.brdKrw = function (m, krw, plan = {}) { const k = b0 ? b0.call(this, m, krw, plan) : krw; return this.softKrw(m, k, plan); };
  const c0 = P.meetCtx; P.meetCtx = function (...a) { const o = c0.apply(this, a); try { const d = this.dryCtx(); if (d) o.dry = d; } catch { /* 예전 기준 */ } return o; };
  const h0 = P.highScore; P.highScore = function (res, ...a) { return h0.call(this, res?.dry?.needN > 0 ? { ...res, need: res.dry.needN } : res, ...a); };
  // 🔧 v228.43 검사 ④: 대기 작전 재확인(recheck) 동안 그 작전을 기억 → 작전에 실린 🏜 꼬리표(w.dry)를 결재로
  const r0 = P.recheck; if (r0) P.recheck = Object.assign(async function (w, ...a) { const o = this.sgW; this.sgW = w; try { return await r0.call(this, w, ...a); } finally { this.sgW = o; } }, r0);
  const p0 = P.propose; P.propose = Object.assign(async function (res, ...a) {
    let mine = null;
    try { const d = dryOf(res, this.sgW); mine = d ? { m: res.market, steps: d } : null; this.sgDry = mine; } catch { this.sgDry = null; } // 꼬리표만
    try { return await p0.call(this, res, ...a); } finally { if (this.sgDry === mine) this.sgDry = null; }
  }, p0);
  const x0 = P.exitMeas; P.exitMeas = function (pos, ...a) { const m = x0 ? x0.call(this, pos, ...a) : {}; let t = {}; try { t = this.softTrade(pos); } catch { t = {}; } return { ...(m || {}), ...t }; };
  const a0 = P.allinTick; P.allinTick = function (...a) { const r = a0.apply(this, a); try { this.sgTick(); } catch { /* 다음 */ } return r; };
}
