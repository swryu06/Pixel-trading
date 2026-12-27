// 📝 v228.39 다인 계획 Haiku 깊게 그림자 (대표님: "다인 계획 Haiku 깊게, 그림자로 먼저")
//  ⚙ dainHk: 'shadow'(기본) · 'on' · 'off'  ·  ⚙ dainAi===true(예전 Sonnet AI 계획)면 그게 이김 (이 길은 안 씀 · 그림자도 없음)
//  그림자: 실전 계획은 코드(dainPlanCode) 그대로 · 코드 계획이 정해진 뒤 Haiku 깊게 다인 계획을 따로 불러 기록만 (기다리지 않음 · 시간 초과)
//   → 두 계획(손절·목표·크기·확신·결정)을 회의 번호 + 코인으로 기록 (dainHkLog)
//  채점: 같은 진입(회의 가격)·같은 봉(회의 뒤 5분봉만 · 미래 안 봄)으로 두 계획의 손절·목표를 돌림
//   · 실제로 산 회의는 그 거래가 닫힌 시각까지 · 안 산 후보는 60분 (점수판 xr 과 같은 창) · 봉 안에서 손절·목표 둘 다 닿으면 손절 먼저 (불리하게)
//   · 비용: 한쪽 수수료 0.04% + 미끄러짐 0.05% → 왕복 0.18% 뺌 · 관망은 0% · 대기(WAIT)는 그 값에 닿으면 체결로 봄 · 결과 = % × 크기
//  자동 전환: 채점 쌍 20개↑ · Haiku 평균 > 코드 평균 · 결과가 다른 쌍에서 Haiku 가 55%↑ 이김 → 실전 Haiku (다인이 한 번 말함)
//  자동 되돌림: 전환 뒤 Haiku 로 실제 산 거래 최근 15번 합 < 같은 창 코드 그림자 합 → 3일 코드 (한 번 말함) → 3일 뒤 그 뒤 쌍만 다시 셈
//  비용: 이 길(INSPH) 하루 1,000원 · AI 하루 예산·곁 일 몫·서킷 브레이커가 걸려 있으면 안 부름 · 키 없음·오프라인이면 안 부름
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { AI_SIDE } from './risk.js';

export const DH = Object.freeze({
  who: 'INSPH', capKRW: 1000, minPairs: 20, winPct: 55, revN: 15, offDays: 3,
  timeoutMs: 90e3, maxFly: 3, horMin: 60, minBars: 6, maxAgeH: 16, barMin: 5,
  fee: 0.04, slip: 0.05, keep: 300, st: 'dainHkSt', log: 'dainHkLog',
});
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dhDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const RT = r3((DH.fee + DH.slip) * 2); // 왕복 비용 %

// ⚙ 모드: 'ai'(dainAi 켬 · 이 길 안 씀) · 'off' · 'on' · 'shadow'
export const dhMode = cfg => (cfg?.dainAi === true ? 'ai' : cfg?.dainHk === 'off' ? 'off' : cfg?.dainHk === 'on' ? 'on' : 'shadow');
export const dhState = () => { try { const s = load(DH.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const dhLog = () => { try { const a = load(DH.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const putLog = a => save(DH.log, a.slice(-DH.keep));
// 지금 상태: 'shadow' · 'promoted' · 'rest'(되돌림 3일)
export function dhPhase(st = dhState(), now = Date.now()) {
  if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest';
  return st.ph === 'promoted' ? 'promoted' : 'shadow';
}
// 실전 계획이 Haiku 인가
export function dhLive(cfg, now = Date.now(), st = dhState()) {
  const m = dhMode(cfg);
  return m === 'on' || (m === 'shadow' && dhPhase(st, now) === 'promoted');
}

// 💸 이 길 오늘 비용 (직원별 비용 기록 aicost · INSPH)
export function dhCost(now = Date.now()) { try { return +load('aicost', {})?.[dhDay(now)]?.[DH.who] || 0; } catch { return 0; } }
// 🛑 브레이커 단계 (main.js 가 엔진 것을 끼움 · 시험은 바꿔 끼움)
let probe = { brake: () => 'healthy', online: () => globalThis.navigator?.onLine !== false };
export function dhDeps(o = {}) { probe = { ...probe, ...o }; }
export const dhTimeoutMs = () => { try { const t = +probe.timeoutMs?.(); return t > 0 ? t : DH.timeoutMs; } catch { return DH.timeoutMs; } };
// 안 부를 이유 ('' 이면 부름)
//  day: st.day (aiKRW · aiSide) · keyOk: AI 키 있음 · fly: 지금 날아가는 그림자 수 · live: 실전 Haiku (곁 일 몫은 안 봄)
export function dhSkip({ cfg, day = {}, keyOk = false, now = Date.now(), cost = dhCost(now), fly = 0, live = false } = {}) {
  const m = dhMode(cfg);
  if (m === 'ai' || m === 'off') return m === 'ai' ? 'Sonnet AI 계획 켬' : '끔';
  if (!keyOk) return '키 없음';
  let on = true; try { on = probe.online() !== false; } catch { on = true; }
  if (!on) return '오프라인';
  let bk = 'healthy'; try { bk = probe.brake() || 'healthy'; } catch { bk = 'healthy'; }
  if (bk !== 'healthy') return `브레이커 ${bk}`;
  const b = +cfg?.aiDailyBudgetKRW || 0;
  if (b > 0 && (+day?.aiKRW || 0) >= b) return '오늘 AI 예산 다 씀';
  if (!live && b > 0 && (+day?.aiSide || 0) >= Math.round(b * AI_SIDE.k)) return '곁 일 몫 다 씀'; // 그림자는 곁 일 몫
  if (cost >= DH.capKRW) return `오늘 ${DH.capKRW.toLocaleString()}원 다 씀`;
  if (fly >= DH.maxFly) return '이미 부르는 중';
  return '';
}

// 계획 한 칸 (기록 모양): d 결정 · e 진입 · s 손절 · t 목표 · z 크기 · f 확신
export function dhPlan(d) {
  if (!d) return null;
  const p = d.plan || {}, dec = ['BUY', 'HOLD', 'WAIT'].includes(d.decision) ? d.decision : 'HOLD';
  return { d: dec, ...(fin(+d.entry) && +d.entry > 0 ? { e: +d.entry } : {}), s: +p.stop_price || null, t: +p.target_price || null, z: fin(+d.size) && +d.size > 0 ? +d.size : 1, f: fin(+d.conf) ? +d.conf : null };
}
// 쌍 하나 기록 (코드 계획은 바로 · Haiku 는 답이 오면 dhFill)
export function dhAdd(row) {
  if (!row?.m || !fin(row.at)) return null;
  const a = dhLog(), id = `${row.at}|${row.m}`;
  a.push({ id, ...row }); putLog(a); return id;
}
export function dhFill(id, h) {
  const a = dhLog(), r = a.find(x => x.id === id); if (!r) return false;
  r.h = h; putLog(a); return true;
}

// 📈 한 계획을 봉 위에서 돌림 (bars: 회의 뒤 5분봉 · t 오름차순 · 끝난 봉만) → % (비용 뺌 · 크기 곱함)
//  BUY: 진입 = 회의 가격 · WAIT: 저가가 대기 값에 닿은 봉부터 (그 봉에서 손절도 닿으면 손절) · HOLD: 0
export function dhSim(plan, px, bars) {
  if (!plan || !(px > 0) || !Array.isArray(bars) || !bars.length) return null;
  if (plan.d === 'HOLD') return 0;
  const s = +plan.s, t = +plan.t, z = fin(+plan.z) && +plan.z > 0 ? +plan.z : 1;
  let e = px, i0 = 0;
  if (plan.d === 'WAIT') {
    e = +plan.e; if (!(e > 0 && e < px)) return 0;
    i0 = bars.findIndex(k => k.low <= e); if (i0 < 0) return 0; // 안 닿음 → 안 삼
    const k = bars[i0]; if (k.open < e) e = k.open; // 갭으로 더 아래서 열림
    if (s > 0 && e <= s) return r3((-RT) * z); // 갭이 손절 아래 → 사자마자 손절 (비용만 잃음 · 빼지 않음)
  }
  if (!(s > 0 && s < e && t > e)) return null;
  let out = null;
  for (let i = i0; i < bars.length; i++) {
    const k = bars[i];
    if (i > i0 && k.open <= s) { out = k.open; break; } // 갭 아래로 → 시가
    if (k.low <= s) { out = s; break; } // 손절 먼저 (불리하게)
    if (k.high >= t) { out = i > i0 && k.open >= t ? k.open : t; break; }
  }
  if (out == null) out = bars[bars.length - 1].close; // 창 끝: 종가로 정리
  return r3(((out / e - 1) * 100 - RT) * z);
}

// 채점 창: 실제로 산 쌍은 그 거래가 닫힌 시각까지 · 안 산 쌍은 60분
//  trades: 닫힌 거래 (mno · market · at=닫힌 시각) · held: 지금 보유 (같은 회의로 산 게 아직 안 닫혔으면 null · 기다림)
const sameM = (row, x) => x && Number.isInteger(row.mno) && row.mno > 0 && x.mno === row.mno && x.market === row.m;
export function dhWindow(row, trades = [], now = Date.now(), held = []) {
  const t = (trades || []).find(x => sameM(row, x) && fin(Date.parse(x.at)));
  const age = now - row.at;
  if (t) return { end: Math.min(Date.parse(t.at), row.at + DH.maxAgeH * 3600e3), real: 1 };
  if ((held || []).some(x => sameM(row, x)) && age < DH.maxAgeH * 3600e3) return null; // 샀는데 아직 안 닫힘
  if (age < (DH.horMin + 5) * 60e3) return null;
  return { end: row.at + DH.horMin * 60e3, real: 0 };
}
// 회의 뒤 · 창 끝 전에 끝난 봉만 (미래를 안 봄)
export const dhBars = (cs, at, end) => (cs || []).filter(k => k.t >= at && k.t + DH.barMin * 60e3 <= end).sort((a, b) => a.t - b.t);

// 쌍 하나 채점 (봉이 모자라면 null)
export function dhScoreRow(row, cs, win) {
  if (!row?.h || row.h.err || !row.c || !win) return null;
  const w = dhBars(cs, row.at, win.end);
  if (w.length < Math.min(DH.minBars, Math.max(1, Math.floor((win.end - row.at) / (DH.barMin * 60e3))))) return null;
  const c = dhSim(row.c, row.px, w), h = dhSim(row.h, row.px, w);
  if (!fin(c) || !fin(h)) return null;
  return { cr: c, hr: h, real: win.real, n: w.length };
}

const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
// 엔진 채점(journal scorePredictions)이 부름 · api.candles(m, 5, 200) · 몇 쌍 채점했나
export async function dhScore(api, trades = [], now = Date.now(), held = []) {
  const a = dhLog(); if (!a.length) return 0;
  const due = a.filter(r => r.sc === undefined && r.h && !r.h.err && r.c);
  const byM = {}, out = {};
  for (const r of due) { const w = dhWindow(r, trades, now, held); if (w) (byM[r.m] ||= []).push([r, w]); }
  for (const [m, list] of Object.entries(byM)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })); } catch { continue; }
    for (const [r, w] of list) { const x = dhScoreRow(r, cs, w); if (x) out[r.id] = x; }
  }
  // 기다리는 동안 dhFill/dhAdd 가 쓴 걸 안 지움: 다시 읽고 점수만 합침
  const b = dhLog(); let n = 0;
  for (const r of b) {
    if (r.sc !== undefined) continue;
    if (out[r.id] !== undefined) { r.sc = out[r.id]; n++; }
    else if (now - r.at > (DH.maxAgeH + 1) * 3600e3) r.sc = null; // 너무 오래된(봉이 없는) 줄은 채점 안 함으로 닫음
  }
  putLog(b);
  return n;
}

// 성적 (from 뒤 채점된 쌍) · 결과가 다른 쌍에서 Haiku 승률
export function dhStats(log = dhLog(), { from = 0 } = {}) {
  const S = log.filter(r => r?.sc && fin(r.sc.cr) && fin(r.sc.hr) && r.at >= (from || 0));
  const n = S.length, mean = k => (n ? r3(S.reduce((s, r) => s + r.sc[k], 0) / n) : null);
  const diff = S.filter(r => Math.abs(r.sc.hr - r.sc.cr) > 1e-6), win = diff.filter(r => r.sc.hr > r.sc.cr).length;
  return { n, h: mean('hr'), c: mean('cr'), diff: diff.length, win, winPct: diff.length ? Math.round(win / diff.length * 100) : null };
}
export const dhPromoteOk = g => g.n >= DH.minPairs && fin(g.h) && fin(g.c) && g.h > g.c && g.diff > 0 && g.win / g.diff >= DH.winPct / 100;
// 전환 뒤 Haiku 로 실제 산 거래 최근 15번 (같은 창 코드 그림자와 합 비교)
export function dhRevert(log = dhLog(), from = 0) {
  const T = log.filter(r => r?.sc && r.live === 'hk' && r.sc.real && r.at >= (from || 0)).slice(-DH.revN);
  const hs = r3(T.reduce((s, r) => s + r.sc.hr, 0)), cs = r3(T.reduce((s, r) => s + r.sc.cr, 0));
  return { n: T.length, hs, cs, off: T.length >= DH.revN && hs < cs };
}
// 🔁 점검 (회의마다 · 상태가 바뀌면 { say } 한 번)
export function dhTick(cfg, now = Date.now()) {
  if (dhMode(cfg) !== 'shadow') return null;
  const st = dhState(), ph = dhPhase(st, now);
  if (ph === 'rest') return null;
  if (st.ph === 'rest') { save(DH.st, { ...st, ph: 'shadow', from: st.until }); return null; } // 3일 지남 → 그 뒤 쌍만 다시
  if (ph === 'shadow') {
    const g = dhStats(dhLog(), { from: st.from || 0 });
    if (!dhPromoteOk(g)) return null;
    if (!refOk('dainHk', () => ({ rows: dhLog().filter(r => r?.sc && fin(r.sc.cr) && fin(r.sc.hr) && r.at >= (st.from || 0)).map(r => ({ k: `dh|${r.id || r.at}`, m: r.m, at: r.at, v: r.sc.hr - r.sc.cr })) }), { ko: '📝 다인 Haiku 계획', now })) return null; // 🧮 v228.92 심판 보류 → 코드 계획 그대로
    save(DH.st, { ...st, ph: 'promoted', at: now, g: { n: g.n, h: g.h, c: g.c, w: g.winPct } });
    return { ph: 'promoted', say: `🧠 Haiku 계획이 코드보다 나아 실전 전환 (${g.n}쌍 · Haiku ${pc(g.h)} vs 코드 ${pc(g.c)} · 다른 쌍 ${g.winPct}% 이김)` };
  }
  const rv = dhRevert(dhLog(), st.at || 0);
  if (!rv.off) return null;
  const until = now + DH.offDays * 86400e3;
  save(DH.st, { ...st, ph: 'rest', until, offAt: now, rv });
  return { ph: 'rest', say: `↩ Haiku 계획 최근 ${rv.n}번 합 ${pc(rv.hs)} < 코드 그림자 ${pc(rv.cs)} → ${DH.offDays}일 코드 계획으로 돌아가요` };
}

// 📋 장치 현황판 한 줄
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');
export function dhLine(cfg, now = Date.now()) {
  const m = dhMode(cfg);
  if (m === 'ai') return '📝 다인 Haiku 그림자: ⚙ 다인 AI 계획(Sonnet) 켬이라 안 씀';
  if (m === 'off') return '📝 다인 Haiku 그림자: ⚙ 끔';
  const st = dhState(), ph = dhPhase(st, now), g = dhStats(dhLog(), { from: ph === 'promoted' ? 0 : st.from || 0 });
  const tag = m === 'on' ? '⚙ 늘 Haiku (실전)' : ph === 'promoted' ? '🧠 실전 Haiku' : ph === 'rest' ? `↩ 코드로 쉼 ~${new Date(st.until + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : `그림자 (${DH.minPairs}쌍↑ · 평균 더 높고 ${DH.winPct}%↑ 이기면 전환)`;
  return `📝 다인 Haiku 그림자 ${g.n}쌍 · Haiku ${pc(g.h)} vs 코드 ${pc(g.c)} · ${tag} · 오늘 ₩${Math.round(dhCost(now)).toLocaleString()}/${DH.capKRW.toLocaleString()}`;
}
export const dhHtml = (cfg, now = Date.now()) => { try { return `<p class="note dainhk">${esc(dhLine(cfg, now))}</p>`; } catch { return ''; } };
