// 👔 v228.111 승우 매수 늘리기 6가지 (대표님 승인 6개 모두 · ⚙ aceMore 'live'(기본) · 'shadow' 기록·채점만 · 'off' 예전 그대로)
//  왜: 승우가 회의의 ~92%를 관망으로 끝내고 그 이유의 ~68%가 '바로 위 저항'. 안전 규칙은 하나도 안 풀고, 승우 관망·애매한 매수만 '작게' 삼
//   1 🧱 저항만 이유인 관망 · 저항 약함/모름(rsJudge 막는 저항 아님) → 지금 ×0.5 매수
//   4 ⏳ 저항만 이유인 관망 · 저항 강함(rsJudge block) → 15분 코드 조건 주문 (0원): 닫힌 1분봉이 저항 + 1틱 위에서 마감 · 거래량 ≥ 20봉 평균 ×1.2
//        또는 지지/진입 −0.3% 띠까지 눌렸다가 다음 1분봉 양봉 → ×0.5 매수 · 손절 깨짐 · 15분 지나면 취소 · 코인당 하나 · 다시 켜면 기록만(주문 안 함)
//   5 🤏 승우가 SMALL_BUY(작게 사기)를 고름 → BUY · 크기 ×0.3 (지시문·양식에 한 문장 · 예전 답도 그대로 읽힘)
//   2 🎚 승우 매수인데 확신이 기준보다 5점 이내로 모자람 (🧪 맛보기가 못 사는 경우만 · 맛보기가 사면 안 더함) → ×0.25
//   3 🔁 숫자 근거 없는 승우 관망 → 코드 숫자표를 보여 주고 한 번 다시 묻기 (하루 6번 · 같은 모델·예산) → 매수면 평소 크기 (뒤 관문 그대로)
//   6 ➕ 같은 회의 2등 후보도 기준·위원회·승우를 통과하면 ×0.5 (회의당 1개 · 새 회의 안 엶 · 심사 하나만 더)
//   7 🧱 v228.115 다인이 '바로 위 저항·매도벽' 하나만으로 관망 (승우 앞에서 멈춤) → 4번과 같은 15분 조건 주문 ×0.5
//        걸 때·닿을 때 둘 다 코드 리스크 팀(태오→민호→서진 · 타이밍 위험은 안 셈)이 막으면 안 삼 · 공지·BTC 급락·호가 얇음이면 안 걸음
//  순서: 저항 강함→4 · 약함/모름→1 · 승우 SMALL_BUY→5 · 그 밖 기준 아래 매수→2 · 숫자 없는 관망→3
//  안전: 꼬리표 pos.ai.am = '1'~'7' (거래 trade.ai.am) · 하루 이 길로 산 것 15건까지 · 손절·예산·동시 보유·하루 손실·브레이커·공지·호가 얇음·BTC 급락·틱 검사는 그대로
//   ↩ 자동 복귀: 항목마다 최근 15건 비용 뺀 평균 < 0 · t < −1 → 그 항목 3일 연습(기록만) · 전체 최근 30건 평균 < 0 · t < −1.5 → 7개 모두 3일 연습
//   연습(⚙ shadow · 쉼 · 하루 한도)은 그때 샀다면을 줄로 남기고 60분 뒤 비용 빼고 채점 (holdbook 과 같은 셈 · mbOutcome)
//  가벼운 모듈 (store · rsoft · acevo · morebuy 만 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈)
import { load, save, srvView } from './store.js';
import { rsJudge } from './rsoft.js';
import { avConcrete } from './acevo.js';
import { mbOutcome, tOf, kstDay } from './morebuy.js';

export const AM = Object.freeze({ addUp: 0.1, st: 'aceMoreSt', log: 'aceMoreLog', bk: 'aceMoreBook', wk: 'aceMoreW', dayCap: 15, rqCap: 6, itN: 15, itT: -1, gN: 30, gT: -1.5, offDays: 3, lowGap: 5, watchMin: 15, trigMs: 60e3, brkVol: 1.2, volN: 20, band: 0.3, maxW: 3, runPct: 0.5, runR: 0.5, pollMs: 10e3, dedupMin: 60, days: 21, cap: 900, gradeMin: 65, maxAgeH: 16, perRun: 24, tickMs: 10 * 60e3, keepLog: 400, slimMax: 1500 });
export const AM_G = Object.freeze(['1', '2', '3', '4', '5', '6', '7']);
export const AM_K = Object.freeze({ 1: 0.5, 2: 0.25, 3: 1, 4: 0.5, 5: 0.3, 6: 0.5, 7: 0.5 });
export const AM_KO = Object.freeze({ 1: '🧱 저항 약함 → 작게', 2: '🎚 확신 조금 모자람', 3: '🔁 숫자표 보고 다시 묻기', 4: '⏳ 저항 넘으면·눌리면 사기', 5: '🤏 승우 작게 사기', 6: '➕ 2등도 작게', 7: '🧱 다인 매도벽 → 넘으면 사' });
export const AM_PH = Object.freeze({ l: '실전', r: '쉼', s: '연습', o: '꺼짐', c: '오늘 한도' });
const HARD = ['notice', 'btc_drop', 'thin_book']; // 숫자 근거가 없어도 다시 묻지 않는 위험 (공지·BTC 급락·호가 얇음)
const fin = Number.isFinite;
const DAY = 86400e3;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };
// 빗썸 호가 단위 (wall.js tickOf 와 같은 표 · 가벼운 모듈이라 따로)
export const amTickSz = p => { p = +p || 0; return p >= 1e6 ? 1000 : p >= 5e5 ? 500 : p >= 1e5 ? 100 : p >= 5e4 ? 50 : p >= 1e4 ? 10 : p >= 5e3 ? 5 : p >= 100 ? 1 : p >= 10 ? 0.01 : p >= 1 ? 0.001 : 0.0001; }; // 🎯 v228.118 빗썸 실제 표
const pxR = v => +(+v).toPrecision(8);

export const amMode = cfg => (cfg?.aceMore === 'off' ? 'off' : cfg?.aceMore === 'shadow' ? 'shadow' : 'live');
// 🟢 v228.x 조건 닿으면 그냥 삼 (대표님: "대기 주문이 있어서 안 사는 게 뭐야 그냥 사라고") · ⚙ waitGo 끔(false·'off') = 예전 그대로
//  같은 코인 다른 작전(⏳ 대기·⏳ 조건부)이 있어도 먼저 닿은 쪽이 사고 나머지는 '정리'(merged) · 같은 코인 주문이 도는 중이면 60초 다시 · 다른 코인 주문·회의 중이면 조건 시간 안에서 다시
//  '눌리면 사': 눌림 줄에 닿으면 바로 (양봉 안 기다림 · 손절 아래면 취소) · 다시 켜도 실전이던 조건은 실전으로 이어 봄
export const wgOn = cfg => !(cfg?.waitGo === false || cfg?.waitGo === 'off');
const runOf = w => Math.min(AM.runPct, (+w?.sp > 0 ? +w.sp : AM.runPct / AM.runR) * AM.runR);
// 다시 켜도 이어 사려고 저장하는 회의 결과 (긴 목록·글은 버림 · 너무 크면 꼭 쓰는 칸만 · 그래도 크면 null = 기록만)
const resV = (v, d = 0) => {
  if (v == null || typeof v === 'boolean' || (typeof v === 'number' && fin(v))) return v;
  if (typeof v === 'string') return v.length > 300 ? v.slice(0, 300) : v;
  if (typeof v !== 'object' || d > 5) return undefined;
  if (Array.isArray(v)) return v.length > 12 ? undefined : v.map(y => resV(y, d + 1)).filter(y => y !== undefined);
  const o = {}; for (const [k, y] of Object.entries(v)) { if (k === 'others' || k === 'extras') continue; const z = resV(y, d + 1); if (z !== undefined) o[k] = z; } return o;
};
export function amResSlim(res, max = 12000) {
  try {
    if (!res || typeof res !== 'object' || !res.market) return null;
    let o = resV(res); if (JSON.stringify(o).length <= max) return o;
    const p = res.pick || {};
    o = resV({ market: res.market, name: res.name, mno: res.mno, plan: res.plan, ace: res.ace, guard: res.guard, ai: res.ai, amP: res.amP, regime: res.regime, need: res.need, via: res.via,
      pick: { market: p.market, name: p.name, via: p.via, ticker: p.ticker, book: p.book ? { spreadPct: p.book.spreadPct } : undefined, f: p.f ? { atrPct: p.f.atrPct } : undefined, sim: p.sim ? { atr: p.sim.atr, atr5: p.sim.atr5, stopPct: p.sim.stopPct, targetPct: p.sim.targetPct, pass: p.sim.pass } : undefined, sf: p.sf?.m5 ? { m5: { atrPct: p.sf.m5.atrPct } } : undefined } });
    return JSON.stringify(o).length <= max ? o : null;
  } catch { return null; }
}

// ── 상태 { it:{ '1'..'6': { rest:{until,at,n,m,t}, from } }, g:{ rest, from }, d:{ [KST 날짜]: { n, k:{g:n}, rq } } } ─────
let ST = null;
const blank = () => ({ v: 1, it: {}, g: {}, d: {} });
export function amState() {
  if (ST) return ST;
  try { const s = load(AM.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? { ...blank(), ...s } : blank(); } catch { ST = blank(); }
  for (const k of ['it', 'g', 'd']) if (!ST[k] || typeof ST[k] !== 'object' || Array.isArray(ST[k])) ST[k] = {};
  return ST;
}
export const _amReset = () => { ST = null; BK = null; };
function stSave() { if (!ST) return; try { const ks = Object.keys(ST.d).sort(); for (const k of ks.slice(0, -8)) delete ST.d[k]; save(AM.st, ST); } catch { /* 저장 못 해도 매매 그대로 */ } }
const dayOf = (st, now) => { const d = (st.d[kstDay(now)] ||= { n: 0, k: {}, rq: 0 }); d.k ||= {}; return d; };
export const amToday = (now = Date.now(), st = amState()) => +st.d?.[kstDay(now)]?.n || 0;
export const amRqToday = (now = Date.now(), st = amState()) => +st.d?.[kstDay(now)]?.rq || 0;
const restOn = (x, now) => !!x?.rest && fin(+x.rest.until) && now < +x.rest.until;
export const amRest = (g, now = Date.now(), st = amState()) => restOn(st.it?.[g], now) || restOn(st.g, now);
// 이 항목을 지금 실제로 사나: 'live' · 'shadow'(기록만: ⚙ 연습 · 쉼 · 하루 한도) · 'off'(예전 그대로)
export function amGate(cfg, g, now = Date.now(), st = amState()) {
  const m = amMode(cfg); if (m === 'off' || !AM_G.includes(String(g))) return 'off';
  if (m === 'shadow' || amRest(String(g), now, st)) return 'shadow';
  return amToday(now, st) >= AM.dayCap ? 'shadow' : 'live';
}
// 산 것 하나 (엔진 propose 가 'buy'·'probe' 로 끝났을 때) → 하루 수 · 기록
export function amTake(g, m, mno = null, now = Date.now()) {
  const st = amState(), d = dayOf(st, now); d.n = (+d.n || 0) + 1; d.k[g] = (+d.k[g] || 0) + 1; stSave();
  try { const a = amLog(); a.push({ at: now, g: String(g), m, ...(Number.isInteger(mno) ? { mno } : {}) }); save(AM.log, a.slice(-AM.keepLog)); } catch { /* 기록만 */ }
}
export const amLog = () => { try { const a = load(AM.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const rqTake = now => { const st = amState(), d = dayOf(st, now); d.rq = (+d.rq || 0) + 1; stSave(); };

// ── 연습 줄 (그때 샀다면 · 60분 뒤 비용 빼고 채점) ────────────────────────
let BK = null;
export function amRows() {
  if (BK) return BK;
  try { const s = load(AM.bk, null); BK = Array.isArray(s?.rows) ? s.rows.filter(r => r && AM_G.includes(r.g) && typeof r.m === 'string' && fin(r.at)) : []; } catch { BK = []; }
  return BK;
}
function bkSave(now = Date.now()) { const rows = amRows().filter(r => now - r.at <= AM.days * DAY && r.at <= now + 60e3).sort((a, b) => a.at - b.at).slice(-AM.cap); BK = rows; try { save(AM.bk, { v: 1, rows }); } catch { /* 기록만 */ } }
export function amAddRow(row, now = Date.now()) {
  if (!row || !AM_G.includes(row.g) || !row.m || !(row.px > 0)) return false;
  const rows = amRows();
  if (rows.some(r => r.g === row.g && r.m === row.m && Math.abs(r.at - row.at) < AM.dedupMin * 60e3)) return false;
  rows.push(row); bkSave(now); return true;
}
// 회의 후보 → 줄 { g, m, at, px(값 × (1 + 반 스프레드)), hs, rt, sp, tp, k }
export function amRowOf(g, pick, plan, cfg, now = Date.now(), o = {}) {
  const p0 = +(o.px ?? pick?.ticker?.price), sp0 = +pick?.book?.spreadPct, hs = fin(sp0) && sp0 > 0 ? sp0 / 2 : (fin(+o.hs) ? +o.hs : 0);
  if (!(p0 > 0) || !pick?.market) return null;
  const st = +plan?.stop_price, tg = +plan?.target_price;
  const sp = fin(+o.sp) && o.sp > 0 ? +o.sp : st > 0 && st < p0 ? (1 - st / p0) * 100 : +pick?.sim?.stopPct;
  const tp = fin(+o.tp) && o.tp > 0 ? +o.tp : tg > p0 ? (tg / p0 - 1) * 100 : +pick?.sim?.targetPct;
  return { g: String(g), m: pick.market, at: now, px: pxR(p0 * (1 + hs / 100)), rt: r3(rtOf(cfg)), k: AM_K[g], ...(hs > 0 ? { hs: r3(hs) } : {}), ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}) };
}
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
export async function amGrade(api, now = Date.now()) {
  const rows = amRows(); let n = 0; const byM = {};
  for (const r of rows) { if (r.gr || r.gx || now - r.at < AM.gradeMin * 60e3) continue; if (now - r.at > AM.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, AM.perRun)) {
    let cs; try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) { const g = mbOutcome(r, cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3)); if (g) { r.gr = g; n++; } }
  }
  if (n) bkSave(now);
  return n;
}

// ── 자동 복귀 (10분마다 · 닫힌 거래 trade.ai.am) ─────────────────────────
const tagged = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.mode !== 'hand' && (!mode || (t.mode || 'dry') === mode) && AM_G.includes(String(t.ai?.am || '')) && fin(+t.pct) && fin(Date.parse(t.at || t.opened)))
  .map(t => ({ g: String(t.ai.am), at: Date.parse(t.at || t.opened), v: +t.pct })).sort((a, b) => a.at - b.at);
export const amStat = xs => { const v = xs.map(x => x.v); return { n: v.length, m: r3(mean(v)), t: tOf(v) }; };
// 한 걸음: 쉼 끝 → 다시 실전(그 뒤 거래만 셈) · 항목 나쁨 → 그 항목 3일 연습 · 전체 나쁨 → 6개 모두 3일 연습 → 바뀐 말 []
export function amStep(cfg, trades = [], now = Date.now()) {
  if (amMode(cfg) === 'off') return [];
  const st = amState(), says = [], tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null, T = tagged(trades, tm);
  let ch = false;
  for (const g of AM_G) { const x = (st.it[g] ||= {}); if (x.rest && !restOn(x, now)) { x.from = +x.rest.until; delete x.rest; ch = true; says.push(`👔 승우 매수 늘리기 ${g}번(${AM_KO[g]}): ${AM.offDays}일 연습 끝 → 다시 실전 (그 뒤 거래만 셈)`); } }
  if (st.g.rest && !restOn(st.g, now)) { st.g.from = +st.g.rest.until; delete st.g.rest; ch = true; says.push(`👔 승우 매수 늘리기: 전체 ${AM.offDays}일 연습 끝 → ${AM_G.length}가지 다시 실전`); }
  if (!restOn(st.g, now)) {
    const xs = T.filter(x => x.at >= (+st.g.from || 0)).slice(-AM.gN), S = amStat(xs);
    if (S.n >= AM.gN && S.m < 0 && S.t != null && S.t < AM.gT) { const until = now + AM.offDays * DAY; st.g.rest = { until, at: now, ...S }; ch = true; says.push(`↩ 👔 승우 매수 늘리기로 산 최근 ${S.n}건 평균 ${sg(S.m)} (t ${S.t}) → ${AM_G.length}가지 모두 ${AM.offDays}일 연습 (기록만 · ${md(until)} 뒤 다시)`); }
  }
  for (const g of AM_G) {
    const x = st.it[g]; if (restOn(x, now)) continue;
    const xs = T.filter(y => y.g === g && y.at >= (+x.from || 0)).slice(-AM.itN), S = amStat(xs);
    if (S.n >= AM.itN && S.m < 0 && S.t != null && S.t < AM.itT) { const until = now + AM.offDays * DAY; x.rest = { until, at: now, ...S }; ch = true; says.push(`↩ 👔 ${g}번(${AM_KO[g]})으로 산 최근 ${S.n}건 평균 ${sg(S.m)} (t ${S.t}) → 그 항목만 ${AM.offDays}일 연습 (기록만 · ${md(until)} 뒤 다시)`); }
  }
  if (ch) stSave();
  return says;
}

// ── 승우 지시문 · 양식 · 답 읽기 ──────────────────────────────────────────
// 고정 문장 (실전일 때만 붙음 · 늘 같은 글이라 캐시 그대로)
export const AM_SMALL_RULE = ' 🤏 작게 사기: 근거는 있으나 확신·위험 때문에 평소 크기로는 못 사겠으면 verdict small_buy (양식에 decision 이 있으면 SMALL_BUY) 를 고르세요 → 코드가 ×0.3 크기로 삽니다 (손절·예산·한도 검사는 그대로). 근거가 없으면 기각(HOLD)입니다.';
// 승우 답 → small_buy·SMALL_BUY 를 BUY(approve) + a.amS (실전일 때만 · 예전 답은 그대로)
export function amParse(a, on = true) {
  if (!on || !a || typeof a !== 'object') return a;
  const sb = v => typeof v === 'string' && /^\s*small[\s_-]?buy\s*$/i.test(v); // 🔧 검토: 대소문자·칸 섞인 답도 (Haiku 가 verdict 에 SMALL_BUY 를 쓰는 경우 등)
  if (sb(a.verdict)) { a.verdict = 'approve'; a.amS = 1; }
  if (sb(a.decision)) { a.decision = 'BUY'; a.amS = 1; }
  return a;
}
const codesOf = a => [...new Set((Array.isArray(a?.risk_codes) ? a.risk_codes : []).filter(x => typeof x === 'string'))];
// 강한 저항(item 4) 조건 주문 칸: 저항 줄 · 넘는 값(+1틱) · 지지 띠 · 손절 · 15분
export function amWatchSpec(pick, plan, J, o = {}) {
  const px = +pick?.ticker?.price, now = o.now ?? Date.now(); if (!(px > 0) || !J) return null;
  const ru = Array.isArray(pick?.cf?.ru) ? pick.cf.ru.filter(x => Array.isArray(x) && +x[0] > 0).map(x => [+x[0], +x[1] || 0]) : [];
  let lvl = fin(+o.lvl) && +o.lvl > px ? +o.lvl : null; // 7: 다인이 본 매도벽 값 그대로
  if (!(lvl > px) && J.why === 'wall') { const w = +pick?.tape?.askWall?.price; lvl = w > px ? w : fin(+J.wall) ? px * (1 + J.wall / 100) : null; }
  if (!(lvl > px)) { const up = ru.filter(x => x[0] > px).sort((a, b) => a[0] - b[0])[0]; lvl = up ? up[0] : fin(+J.rp) && J.rp > 0 ? px * (1 + J.rp / 100) : null; }
  const stop = +plan?.stop_price; if (!(lvl > px) || !(stop > 0 && stop < px)) return null;
  const supL = ru.filter(x => x[0] < px && x[0] > stop).sort((a, b) => b[0] - a[0])[0], e = +o.entry;
  const sup = supL ? supL[0] : e > stop && e <= px ? e : px;
  const tg = +plan?.target_price, sp0 = +pick?.book?.spreadPct;
  return { lvl: pxR(lvl), brk: pxR(lvl + amTickSz(lvl)), sup: pxR(sup), lo: pxR(sup * (1 - AM.band / 100)), stop: pxR(stop), px0: px, sp: r3((1 - stop / px) * 100), ...(tg > px ? { tp: r3((tg / px - 1) * 100) } : {}), ...(fin(sp0) && sp0 > 0 ? { hs: r3(sp0 / 2) } : {}), at: now, until: now + AM.watchMin * 60e3, why: J.why || 'level', ...(o.g ? { g: String(o.g) } : {}) };
}
// 어느 항목인가 (순수 · a 를 안 고침): { g, k, w?, J? } | null
//  o: { a, bar{need,min,po}, pick, plan, cfg, keys(RISK_KEYS), ngCut, acd(승우 조건부 실전), unread, entry, now }
export function amPick(o = {}) {
  const { a, bar, pick, plan, cfg = {} } = o;
  if (!a || !bar || a.code || a.av || o.acd || o.unread || !fin(+bar.need)) return null;
  const codes = codesOf(a), conf = +a.confidence;
  const rsOnly = codes.every(c => c === 'resistance') && (codes.includes('resistance') || !!a.rsc);
  if ((a.decision === 'HOLD' && rsOnly) || (a.decision === 'BUY' && a.rsGo && fin(conf) && conf < bar.min)) {
    let J = null; try { J = rsJudge(pick, cfg); } catch { J = null; }
    if (J?.block) { const w = amWatchSpec(pick, plan, J, { entry: o.entry, now: o.now }); return w ? { g: '4', k: AM_K[4], w, J } : null; }
    return { g: '1', k: AM_K[1], J };
  }
  if (a.decision === 'BUY' && a.amS) return { g: '5', k: AM_K[5] };
  if (a.decision === 'BUY' && fin(conf) && conf < bar.min && bar.need - conf <= AM.lowGap && !o.ngCut) return { g: '2', k: AM_K[2] };
  if (a.decision === 'HOLD' && !codes.some(c => HARD.includes(c)) && (!!a.ng || !avConcrete(a, o.keys))) return { g: '3', k: AM_K[3] };
  return null;
}
const jText = J => (J ? `${J.rp != null ? `위 저항 +${J.rp}%${J.rn != null ? ` · 닿음 ${J.rn}번` : ''}` : J.known ? '1시간 위 저항 없음' : '저항 모름'}${J.wall != null ? ` · 매도벽 +${J.wall}%` : ''}` : '');
export const amWatchText = (w, go = true) => (w ? `${won(w.brk)}원 넘어 마감(거래량 ×${AM.brkVol}↑) 또는 ${won(w.sup)}원까지 ${go ? '눌리면 바로' : '눌렸다 양봉이면'} 사요 (${AM.watchMin}분 · 손절 ${won(w.stop)}원 ${go ? '아래면' : '깨지면'} 취소)` : '');
// 승우 결재 직후 (agents judge · dcSize 뒤 · barHold 앞): a 를 고치고 { g, k, w?, av?, say } 또는 null (예전 그대로)
//  o: amPick 칸 + { ctx, io, skip, veto, cf, hk, ask(req), aReq, reapply(j) → av|null, ground(j), pct, nt() 숫자표 글, budget() }
export async function amAce(o = {}) {
  const cfg = o.ctx?.cfg || o.cfg || {}, now = o.now ?? Date.now(), a = o.a, bar = o.bar, pick = o.pick;
  if (amMode(cfg) === 'off' || o.skip || o.veto || o.cf || !a) return null;
  const P = amPick({ ...o, cfg, now }); if (!P) return null;
  const gate = amGate(cfg, P.g, now); if (gate === 'off') return null;
  const cap = Math.max(0.25, Math.min(1, +o.sizeCap > 0 ? +o.sizeCap : 1)), nm = pick?.name || pick?.market || '', say = t => { try { o.io?.say?.('ACE', t); } catch { /* 말만 */ } };
  const shadow = (g, why = '') => { try { const row = amRowOf(g, pick, o.plan, cfg, now); if (row) amAddRow(row, now); } catch { /* 기록만 */ } say(`👔 승우: ${nm} ${AM_KO[g]}${why ? ` (${why})` : ''} → 👻 연습이라 기록만 (60분 뒤 채점)`); };
  if (P.g === '4') {
    const w = { ...P.w, live: gate === 'live' };
    const t = `👔 승우: ${nm} 저항 강함(${jText(P.J)}) → ${amWatchText(w, wgOn(cfg))}${w.live ? '' : ' · 👻 연습 (닿으면 기록만)'}`;
    say(t); return { g: '4', k: P.k, w, say: t };
  }
  if (P.g === '3') {
    if (amRqToday(now) >= AM.rqCap) return null;
    if (o.budget?.()) return null;
    if (typeof o.ask !== 'function' || !o.aReq) return null;
    let nt = ''; try { nt = o.nt?.() || ''; } catch { nt = ''; }
    if (!nt) return null;
    rqTake(now);
    say(`🔁 ${nm}: 관망 이유에 숫자 근거가 없어 코드 숫자표를 보고 한 번 더 볼게요 (오늘 ${amRqToday(now)}/${AM.rqCap}번).`);
    let j = null;
    try { const r = await o.ask({ ...o.aReq, user: `${o.aReq.user}\n\n🔁 다시 묻기: HOLD 이유에 숫자 근거가 없습니다. 아래 코드 숫자표를 보고 다시 정하세요 (HOLD 면 risk_codes·risk_evidence 에 숫자표 키·값을 적으세요)\n숫자표 (코드 계산):\n${nt}` }); j = r?.json && typeof r.json === 'object' ? { ...r.json } : null; } catch { j = null; }
    if (!j) { say(`🔁 ${nm}: 다시 묻기 답을 못 받아 관망 그대로.`); return null; }
    if (typeof o.pct === 'function') j.confidence = o.pct(j.confidence);
    amParse(j, !!o.smallOn);
    const asked = j.verdict ? j.verdict !== 'reject' : j.decision === 'BUY';
    let av2 = null; try { av2 = o.reapply ? o.reapply(j) : null; } catch { av2 = null; }
    if (!asked || j.decision !== 'BUY' || j.forced || av2?.unread) { say(`🔁 ${nm}: 숫자표를 보고도 관망 그대로.`); return null; }
    try { const gA = o.ground?.(j); if (gA?.a) Object.assign(j, gA.a); } catch { /* 확신 그대로 */ }
    if (gate !== 'live') { shadow('3', '다시 물으니 매수'); return null; }
    const keep = { model: a.model, ace: a.ace, aH: a.aH, aT: a.aT };
    for (const k of Object.keys(a)) delete a[k];
    const k3 = j.amS ? AM_K[5] : 1; // 🔧 검토: 다시 물은 답이 🤏 작게 사기면 ×0.3 (평소 크기로 새지 않게 · 꼬리표는 3)
    Object.assign(a, j, Object.fromEntries(Object.entries(keep).filter(([, v]) => v !== undefined)), { amR: 1, am: '3', ...(k3 < 1 ? { amK3: k3 } : {}) });
    a.size_multiplier = Math.max(0.25, Math.min(+a.size_multiplier > 0 ? +a.size_multiplier : 1, cap));
    const t = `👔 승우: ${nm} 숫자표를 다시 보고 매수로 바꿔요 (확신 ${Math.round(+a.confidence || 0)}% · ${k3 < 1 ? `작게 사기 ×${k3}` : '평소 크기'} · 기준·검사는 그대로)`;
    say(t); return { g: '3', k: k3, ...(av2 && !av2.unread ? { av: av2 } : {}), say: t };
  }
  if (gate !== 'live') { if (P.g === '5') { a.decision = 'HOLD'; if (a.verdict) a.verdict = 'reject'; } shadow(P.g, P.g === '1' ? jText(P.J) : ''); return null; } // 🤏 연습이면 작게 사기도 안 삼 (평소 크기로 새지 않게)
  const c0 = +a.confidence, up = !(c0 >= bar.need);
  a.decision = 'BUY'; if (a.verdict) a.verdict = 'approve';
  a.confidence = Math.max(fin(c0) ? c0 : 0, bar.need);
  if (up) { a.noCal = true; a.forced = a.forced || `am${P.g}`; }
  a.risk_codes = []; a.am = P.g;
  a.size_multiplier = Math.max(0.25, Math.min(+a.size_multiplier > 0 ? +a.size_multiplier : 1, cap));
  const t = P.g === '1' ? `👔 승우: ${nm} 저항 약함${P.J ? ` (${jText(P.J)})` : ''} → 작게 사요 (×${P.k})`
    : P.g === '5' ? `👔 승우: ${nm} 작게 사기 → ×${P.k} 크기로 사요`
      : `👔 승우: ${nm} 확신 ${Math.round(c0)}%로 기준 ${bar.need}%에 조금 모자라 아주 작게 사요 (×${P.k})`;
  say(t); return { g: P.g, k: P.k, say: t };
}
// ── 7 🧱 다인 매도벽 관망 (승우 앞에서 멈춘 회의 · v228.112) ─────────────
// 다인 관망 이유가 '바로 위 저항·매도벽' 하나뿐인가: 코드 계획 = 동헌 매도벽이 목표 바닥 아래(d.hold) · 위험 칸 없음 / AI·섞은 계획 = 위험 칸이 resistance 하나
export function amDainWallOnly(z, dp) {
  if (!z || !dp?.ok || z.verdict !== 'HOLD' || z.wait || dp.d?.decision !== 'HOLD') return false;
  const codes = codesOf(z);
  if (dp.code) return !!dp.d?.hold && !codes.length;
  return codes.length === 1 && codes[0] === 'resistance';
}
// 코드 리스크 팀 사전 검토(agents preRisk) → 막는 이유 ('' 이면 통과): 서진 손익 비율 · 둘 이상 반대 · 공지·BTC 급락·호가 얇음
export function amRkWhy(rk) {
  if (!rk || typeof rk !== 'object') return '리스크 팀 검토 없음';
  if (!rk.ok) return String(rk.why || '리스크 팀 반대').slice(0, 80);
  const hard = [...new Set(Object.values(rk.codes || {}).flat())].filter(c => HARD.includes(c));
  return hard.length ? `위험 ${hard.join('·')}` : '';
}
// 리스크 팀 결론 → 주문 크기 칸 (서진 크기 · 1 위로 안 감)
export function amDainGuard(rk) {
  const v = rk?.views || {}, n = +v.NEUT?.size_multiplier;
  return { approve: true, size_multiplier: fin(n) && n > 0 ? Math.max(0.25, Math.min(1, n)) : 1, premortem: String(v.CONS?.premortem || v.CONS?.key_risk || ''), summary: '🧱 다인 매도벽 조건 주문 (코드 리스크 팀 통과)', code: true };
}
// 어느 조건 주문인가 (순수): o { z, dp, pick, cfg, rk, cf, held, now } → { g:'7', k, w, J } | null
export function amDainPick(o = {}) {
  const { z, dp, pick, cfg = {} } = o;
  if (o.cf || o.held || !amDainWallOnly(z, dp) || amRkWhy(o.rk)) return null;
  const px = +pick?.ticker?.price; if (!(px > 0)) return null;
  let J = null; try { J = rsJudge(pick, cfg); } catch { J = null; }
  const hv = +dp.d?.hold?.v, J7 = { ...(J || {}), why: 'wall' };
  const w = amWatchSpec(pick, dp.plan, J7, { entry: px, now: o.now, g: '7', ...(hv > px ? { lvl: hv } : {}) });
  return w ? { g: '7', k: AM_K[7], w, J: J7 } : null;
}
// 다인 관망 직후 (agents judge · 승우 안 부름): { g:'7', k, w, guard, say } 또는 null (예전 그대로)
export function amDain(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now();
  if (amMode(cfg) === 'off') return null;
  const P = amDainPick({ ...o, cfg, now }); if (!P) return null;
  const gate = amGate(cfg, '7', now); if (gate === 'off') return null;
  const w = { ...P.w, live: gate === 'live' }, nm = o.pick?.name || o.pick?.market || '';
  const t = `👔 승우: ${nm} 다인 매도벽 관망 (${won(w.lvl)}원) → ${amWatchText(w, wgOn(cfg))} · ×${P.k}${w.live ? '' : ' · 👻 연습 (닿으면 기록만)'}`;
  try { o.io?.say?.('ACE', t); } catch { /* 말만 */ }
  return { g: '7', k: P.k, w, guard: amDainGuard(o.rk), say: t };
}
// 6번 연습 줄 (2등이 통과했지만 기록만)
export function amSixRow(r, cfg, now = Date.now()) { try { const row = amRowOf('6', r?.pick, r?.plan, cfg, now); return row ? amAddRow(row, now) : false; } catch { return false; } }

// ── 4번 조건 주문 지켜보기 (순수 한 걸음: 닫힌 1분봉만 · 미래 봉 안 봄) ──────────
// x: { at, w, seen?, pb? } (x.seen · x.pb 를 고침) · bars: normCandles 모양 (t KST 글) → { act: 'brk'|'pull'|'stop'|'exp'|null, px, ref }
//  🟢 v228.x go(⚙ waitGo 켬 · 기본): 눌림은 닫힌 봉이든 지금 만드는 봉이든 저점이 지지 줄에 닿으면 바로 'pull' (양봉 안 기다림)
//     값 = 지금 값(마지막 봉 종가) · 지금 값이 손절 아래면 'stop'(떨어지는 칼) · 줄에서 추격 한도 넘게 튀어 올랐으면 그대로 지켜봄 (다시 내려오면 삼)
export function amBarStep(x, bars, now = Date.now(), go = false) {
  const w = x?.w; if (!w) return { act: null };
  const B = (bars || []).map(k => ({ ...k, ms: typeof k.ms === 'number' ? k.ms : kstMs(k.t) })).filter(k => fin(k.ms) && +k.close > 0).sort((p, q) => p.ms - q.ms);
  const C = B.filter(k => k.ms + 60e3 <= now); // 닫힌 봉만 (만들어지는 봉 버림)
  const t0 = Math.floor((+x.at || 0) / 60e3) * 60e3;
  for (let i = 0; i < C.length; i++) {
    const k = C[i]; if (k.ms < t0 || (fin(x.seen) && k.ms <= x.seen)) continue;
    x.seen = k.ms;
    if (k.ms + 60e3 > +w.until) return { act: 'exp' };
    if (+w.stop > 0 && (go ? +k.close : +k.low) <= +w.stop) return { act: 'stop', px: +k.close }; // 🟢 go: 손절 아래에서 마감했을 때만 (꼬리만 찍고 올라오면 그대로)
    if (!go && fin(x.pb)) { const ok = k.ms === x.pb + 60e3 && +k.close > +k.open; x.pb = null; if (ok) return { act: 'pull', px: +k.close, ref: +w.sup }; }
    const prev = C.slice(Math.max(0, i - AM.volN), i).map(b => +b.volume).filter(v => fin(v) && v >= 0), av = mean(prev);
    if (+k.close >= +w.brk && prev.length >= Math.min(AM.volN, 10) && av > 0 && +k.volume >= AM.brkVol * av) return { act: 'brk', px: +k.close, ref: +w.brk };
    if (go) { if (+w.sup > 0 && +k.low <= +w.sup && !fin(x.tc)) x.tc = k.ms; }
    else if (+k.low <= +w.sup && +k.low >= +w.lo) x.pb = k.ms;
  }
  if (go && +w.sup > 0 && now <= +w.until) {
    const F = B.filter(k => k.ms + 60e3 > now && k.ms <= now && k.ms >= t0).pop() || null, last = F || C[C.length - 1];
    if (!last || last.ms < t0) return { act: null };
    const p = +last.close;
    if (F && +w.stop > 0 && p <= +w.stop) return { act: 'stop', px: p };
    if (F && +F.low <= +w.sup && !fin(x.tc)) x.tc = F.ms;
    if (fin(x.tc) && p > (+w.stop || 0) && p <= +w.sup * (1 + runOf(w) / 100)) return { act: 'pull', px: p, ref: +w.sup };
  }
  return { act: null };
}
const normC = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: k.candle_date_time_kst, open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price, volume: +k.candle_acc_trade_volume }));
const wLoad = () => { try { const a = load(AM.wk, []); return Array.isArray(a) ? a.filter(x => x && x.m && x.w && fin(+x.w.until)) : []; } catch { return []; } };
const wSave = on => { try { save(AM.wk, (on || []).filter(x => !x.done).map(({ id, m, n, w, at, live, seen, pb, tc, r, md }) => ({ id, m, n, w, at, live: !!live, ...(md ? { md } : {}), ...(fin(seen) ? { seen } : {}), ...(fin(pb) ? { pb } : {}), ...(fin(tc) ? { tc } : {}), ...(live && r ? { r } : {}) }))); } catch { /* 기록만 */ } }; // 🟢 r: 다시 켜도 이어 사려고 줄인 회의 결과 (실전만)
export const amWatches = (now = Date.now()) => wLoad().filter(x => now <= +x.w.until);

// ── 엔진 메서드 · 설치 (simpass installSp 자리 · engine.js 안 바꿈 · 어떤 오류도 매매로 안 던짐) ───────
export const amMethods = {
  amAdd(r, now = Date.now()) {
    try {
      const w = r?.amW; if (!w || !r.market || r.decision === 'BUY' || amMode(this.cfg) === 'off' || srvView()) return null;
      const g = AM_G.includes(String(w.g)) ? String(w.g) : '4', live = !!w.live && amGate(this.cfg, g, now) === 'live';
      for (const o of this.amOn || []) if (o.m === r.market) o.done = 1;
      this.amOn = (this.amOn || []).filter(x => !x.done);
      while (this.amOn.length >= AM.maxW) this.amOn.shift().done = 1;
      const x = { id: `${r.market}|${now}`, m: r.market, n: r.name || r.market, w, at: now, live, res: live ? r : null, md: this.cfg?.mode || 'dry', ...(live && wgOn(this.cfg) ? { r: amResSlim(r) } : {}) };
      this.amOn.push(x); this.amLoaded = 1; wSave(this.amOn);
      if (g === '7') try { this.ui?.say?.('ACE', `👔 승우: ${x.n} 🧱 다인 매도벽 조건 주문 걸어 둠 · ${amWatchText(w, wgOn(this.cfg))}${live ? '' : ' · 👻 연습'}`); } catch { /* 말만 */ }
      return x;
    } catch { return null; }
  },
  amEnd(x, out, now = Date.now()) {
    try { x.done = 1; x.out = out; this.amOn = (this.amOn || []).filter(y => y !== x); wSave(this.amOn); } catch { /* 기록만 */ }
  },
  amNo(x, px, ref) {
    const run = Math.min(AM.runPct, (+x.w.sp > 0 ? +x.w.sp : AM.runPct / AM.runR) * AM.runR);
    if (ref > 0 && px > ref * (1 + run / 100)) return 'run';
    // ➕ v228.120 보유 중이어도 삼 (대표님 요청): 회의로 산 보유가 지금 이익(평단 +0.1%↑)일 때만 더 사기 (불타기 · 물타기 절대 안 함)
    //  더 사는 길은 engine.propose 의 ➕ 가진 코인 추가 매수 그대로 (회의 보유만 · 한 코인 한도 · 손실 중 막기 · 코드 몫 있으면 막기)
    const hp = (this.st?.positions || []).filter(p => p.market === x.m);
    // 🤝 v228.126 코드 몫(🎯 유진·🔥 하준 등)만 있는 코인 → 따로 회의 몫 (engine.propose 가 한 코인 한도 − 코드 몫) · 막힘 확인에서 코드 몫을 뺌
    let lot = null; try { lot = this.lotCodeOnly?.(x.m) || null; } catch { lot = null; }
    if (lot) {
      try { if (!(this.lotRoom(lot) >= 6000)) return 'held'; } catch { return 'held'; } // 한 코인 한도 − 코드 몫 < 회의 몫 최소 (lots.js LOT.minBuy)
      if (!wgOn(this.cfg) && ((this.st?.waits || []).some(w => w.market === x.m) || this.st?.pending?.market === x.m)) return 'wait'; // 🟢 켬: 같은 코인 대기 작전은 '정리' · 도는 주문은 amGo 가 60초 다시
      if (this.st?.kill) return 'kill';
      try { if (this.block?.(this.ph?.(), x.m, lot, false)) return 'block'; } catch { return 'block'; }
      return '';
    }
    if (hp.length) {
      const h = hp[0], e = +h.entry;
      if (hp.length > 1 || h.adding || h.partialDone || h.closedWhy || h.scout || !(e > 0) || !(px >= e * (1 + AM.addUp / 100))) return 'held';
      if (typeof this.codeLotOf === 'function' && this.codeLotOf(x.m)) return 'held';
    }
    if (!wgOn(this.cfg) && ((this.st?.waits || []).some(w => w.market === x.m) || this.st?.pending?.market === x.m)) return 'wait'; // 🟢 v228.x 켬: 막지 않음 (먼저 닿은 쪽이 사고 나머지는 정리)
    if (this.st?.kill) return 'kill';
    try { const h = (this.st?.positions || []).find(p => p.market === x.m) || null; if (this.block?.(this.ph?.(), x.m, h)) return 'block'; } catch { return 'block'; } // ➕ 보유 더 사기면 그 보유는 '이미 보유'·보유 수에서 뺌 (engine.propose 와 같게)
    return '';
  },
  async amGo(x, px, now = Date.now()) {
    const r0 = x.res;
    if (this.busy || this.busyFloor || this.st?.pending || this.buyN > 0 || this.waitIn) return wgOn(this.cfg) && this.st?.pending?.market === x.m ? 'busyM' : 'busy'; // 🟢 busyM: 같은 코인 주문이 도는 중 (60초까지만 다시)
    if (!this.timer || this.reloading) return 'halt';
    const g = AM_G.includes(String(x.w?.g)) ? String(x.w.g) : '4';
    if (amGate(this.cfg, g, now) !== 'live') return 'off';
    if (g === '7' && !(+r0?.amP?.plan?.stop_price > 0 && r0?.amP?.guard)) return 'no'; // 🧱 다인 계획·리스크 팀 칸 없이는 안 삼 (크기·손절 모름)
    const k = px / x.w.px0, pl = r0.plan || r0.amP?.plan || {};
    const res = { ...r0, decision: 'BUY', pick: { ...r0.pick, ticker: { ...(r0.pick?.ticker || {}), price: px }, seenAt: now }, plan: { ...pl, ...(pl.stop_price > 0 ? { stop_price: pl.stop_price * k } : {}), ...(pl.target_price > 0 ? { target_price: pl.target_price * k } : {}) },
      ace: { ...(r0.ace || {}), decision: 'BUY', verdict: 'approve', risk_codes: [], confidence: Math.max(+r0.ace?.confidence || 0, +this.needConf?.() || 0), noCal: true, am: g }, guard: { ...(r0.guard || r0.amP?.guard || {}), approve: true }, wait: null, acd: undefined, amW: undefined, amP: undefined, am: g, amK: AM_K[g], ai: { ...(r0.ai || {}), am: g }, extra: false };
    this.busy = true; this.ui?.busy?.('ACE', true);
    try {
      if (g === '7') { // 🧱 닿은 값으로 코드 리스크 팀(태오→민호→서진)을 한 번 더 (막으면 안 삼)
        let why = '';
        try { const A = await import('./agents.js'); const rk = A.preRisk(res.pick, { entry: px, plan: res.plan }, { cfg: this.cfg, btc15: (() => { try { return this.btc15?.() ?? null; } catch { return null; } })(), day: this.st?.day || {} }, r0.amP?.sc !== 0); why = amRkWhy(rk); if (!why) { const s = amDainGuard(rk).size_multiplier; res.guard.size_multiplier = Math.min(+res.guard.size_multiplier > 0 ? +res.guard.size_multiplier : 1, s); } } catch { why = '리스크 팀 검토를 못 함'; }
        if (why) { this.ui?.say?.('GUARD', `👔 ${x.n}: 🧱 조건은 닿았지만 리스크 팀이 막아 안 삽니다 (${why}).`); return 'risk'; }
      }
      this.ui?.say?.('ACE', `👔 승우: ${x.n} ${g === '7' ? '🧱 다인 매도벽 ' : ''}조건 닿음 · ${won(px)}원 → 같은 검사를 다시 거쳐 작게 사요 (×${AM_K[g]} · 손절·목표 같은 %).`);
      let mg = 0; try { mg = wgOn(this.cfg) ? (this.wgOthers?.(x.m, x) || []).length : 0; } catch { mg = 0; }
      if (mg) this.ui?.say?.('ACE', `👔 ${x.n}: 조건 닿음 → 삽니다 (같은 코인 다른 작전은 정리)`);
      x.going = 1;
      let tag; try { tag = (await this.propose(res)) || 'buy'; } finally { x.going = 0; }
      if ((tag === 'buy' || tag === 'probe') && this.st.reMeet?.market === x.m) { this.st.reMeet = null; this.save?.(); }
      return tag;
    } catch (e) { this.ui?.say?.('GUARD', `👔 ${x.n}: 조건 주문 중 문제 (${String(e?.message || e).slice(0, 60)})`); return 'err'; }
    finally { this.busy = false; this.ui?.busy?.('ACE', false); }
  },
  async amTickE(now = Date.now()) {
    if (this.amBusy || srvView()) return;
    if (!this.amLoaded) { // 다시 켬: 예전엔 늘 기록만 · 🟢 v228.x 켬이면 실전이던 조건(줄인 회의 결과 r 있음 · 시간 안 · 그 항목 지금 실전)은 실전으로 이어 봄 (손절·추격 한도는 닿을 때 다시 봄)
      this.amLoaded = 1;
      for (const e of wLoad()) {
        if (!(now <= +e.w.until) || (this.amOn || []).some(x => x.id === e.id)) continue;
        const g = AM_G.includes(String(e.w?.g)) ? String(e.w.g) : '4', rs = wgOn(this.cfg) && e.live && e.md && e.md === (this.cfg?.mode || 'dry') && e.r && typeof e.r === 'object' && e.r.market === e.m && amGate(this.cfg, g, now) === 'live' ? e.r : null;
        (this.amOn ||= []).push({ ...e, live: !!rs, res: rs, ...(rs ? {} : { r: undefined }) });
        if (rs) try { this.ui?.say?.('ACE', `👔 승우: ${e.n} 다시 켜서 조건 주문을 실전으로 이어 봐요 (${Math.max(0, Math.round((+e.w.until - now) / 60e3))}분 남음)`); } catch { /* 말만 */ }
      }
    }
    if (!(this.amOn || []).length || now - (this.amAt || 0) < AM.pollMs) return;
    this.amAt = now; this.amBusy = true;
    try {
      for (const x of [...this.amOn]) {
        if (x.done) continue;
        if (amMode(this.cfg) === 'off') { this.amEnd(x, 'off', now); continue; }
        if (now > +x.w.until + 65e3) { this.amEnd(x, 'exp', now); this.ui?.say?.('ACE', `👔 승우: ${x.n} ${x.w?.g === '7' ? '🧱 다인 매도벽 ' : ''}${AM.watchMin}분 안에 조건이 안 닿아 취소해요.`); continue; }
        if (x.trig && now - (+x.trigAt || 0) > AM.trigMs && (!wgOn(this.cfg) || x.trigM)) { this.amEnd(x, 'busy', now); this.ui?.say?.('ACE', `👔 승우: ${x.n} 조건은 닿았지만 다른 주문이 오래 걸려 취소해요 (낡은 값으로 안 삼).`); continue; } // 🔧 검토: 닿은 뒤 1분 넘게 못 샀으면 손절 깨짐·값 변화를 못 본 낡은 신호 → 취소
        let R = x.trig || null;
        if (R && wgOn(this.cfg)) { // 🟢 다시 해 볼 때 지금 값으로 (낡은 값으로 안 삼 · 손절 아래면 취소 · 눌림에서 너무 튀었으면 다시 지켜봄)
          let p = null; try { const bs = normC(await this.api.candles(x.m, 1, 3)).filter(k => +k.close > 0); p = bs.length ? +bs[bs.length - 1].close : null; } catch { p = null; }
          if (x.done) continue;
          if (!(p > 0)) continue;
          if (+x.w.stop > 0 && p <= +x.w.stop) { this.amEnd(x, 'stop', now); this.ui?.say?.('ACE', `👔 승우: ${x.n} 기다리는 사이 손절 ${won(x.w.stop)}원 아래로 내려가 조건 주문 취소.`); continue; }
          if (R.act === 'pull' && p > +x.w.sup * (1 + runOf(x.w) / 100)) { x.trig = null; x.trigM = 0; continue; }
          if (R.act === 'brk' && (p < (+x.w.lvl > 0 ? +x.w.lvl : +x.w.brk) || p > +x.w.brk * (1 + runOf(x.w) / 100))) { x.trig = null; x.trigM = 0; continue; } // 🔧 검토: 기다리는 사이 저항 줄 아래로 되돌아왔거나(실패한 돌파) 너무 올랐으면 낡은 돌파로 안 삼 → 다시 지켜봄
          R = { ...R, px: p };
        }
        if (!R) {
          if (now < (x.next || 0)) continue;
          let bars; try { bars = normC(await this.api.candles(x.m, 1, AM.volN + 2)); } catch { continue; }
          if (x.done) continue;
          R = amBarStep(x, bars, now, wgOn(this.cfg)); x.next = Math.floor(now / 60e3) * 60e3 + 63e3; wSave(this.amOn);
        }
        if (!R?.act) continue;
        if (R.act === 'exp' || R.act === 'stop') { this.amEnd(x, R.act, now); this.ui?.say?.('ACE', `👔 승우: ${x.n} ${x.w?.g === '7' ? '🧱 ' : ''}${R.act === 'stop' ? `손절 ${won(x.w.stop)}원이 깨져` : `${AM.watchMin}분이 지나`} 조건 주문 취소.`); continue; }
        const no = this.amNo(x, R.px, R.ref);
        if (no) { this.amEnd(x, no, now); if (x.live) this.ui?.say?.('GUARD', `👔 ${x.n}: 조건은 닿았지만 ${no === 'run' ? '너무 올라 (추격 한도)' : no === 'held' ? '이미 보유 중인데 이익이 아니라 (물타기 안 함)' : no === 'wait' ? '대기 주문이 있어' : '새 매수가 막혀'} 안 삽니다.`); continue; }
        const xg = AM_G.includes(String(x.w?.g)) ? String(x.w.g) : '4';
        if (!x.live || !x.res || amGate(this.cfg, xg, now) !== 'live') {
          try { const row = amRowOf(xg, { market: x.m, ticker: { price: R.px } }, null, this.cfg, now, { sp: x.w.sp, tp: x.w.tp, hs: x.w.hs }); if (row) amAddRow(row, now); } catch { /* 기록만 */ }
          this.amEnd(x, 'met', now); this.ui?.say?.('ACE', `👔👻 ${x.n}: 조건(${R.act === 'brk' ? '저항 돌파' : '눌림'}) 닿음 · ${won(R.px)}원 (연습: 주문 없이 기록만 · 60분 뒤 채점)`); continue;
        }
        const r = await this.amGo(x, R.px, now);
        if (r === 'busy' || r === 'busyM') { if (!x.trig || (r === 'busyM' && !x.trigM)) { x.trig = R; x.trigAt = now; } x.trigM = r === 'busyM' ? 1 : 0; continue; } // 다음 10초에 다시 (예전·같은 코인 주문: 1분 안 · 🟢 다른 코인 주문·회의 중: 조건 시간 안)
        this.amEnd(x, r === 'buy' || r === 'probe' ? 'buy' : String(r || 'no').slice(0, 12), now);
      }
    } catch { /* 매매 그대로 */ } finally { this.amBusy = false; }
  },
};
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
let gBusy = null;
export function amTick(eng, now = Date.now()) {
  const cfg = eng?.cfg || {}; if (amMode(cfg) === 'off' || gBusy) return null;
  if (now - (eng.amGrAt || 0) < AM.tickMs && now >= (eng.amGrAt || 0)) return null;
  eng.amGrAt = now;
  gBusy = (async () => {
    try { if (eng.api?.candles) await amGrade(eng.api, now); } catch { /* 채점 못 해도 그대로 */ }
    let says = []; try { says = amStep(cfg, jTrades(), now); } catch { says = []; }
    for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } }
  })().catch(() => null).finally(() => { gBusy = null; });
  return gBusy;
}
export function amInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.amInst) return;
  P.amInst = 1;
  Object.assign(P, amMethods);
  const wrap = (k, fn) => { const o = P[k]; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 크기: amK (0~1) → mult · 찔끔 바닥(floorMult)에도 같은 비율 (엔진 s2SizeX 자리 · 바닥이 ×0.5 를 지우지 않게)
  wrap('s2SizeX', function (o, a) {
    const x = typeof o === 'function' ? o.apply(this, a) : null, res = a[0], k = +res?.amK;
    if (!(k > 0 && k < 1) || !AM_G.includes(String(res?.am || ''))) return x;
    return { m: +(((x?.m > 0 ? x.m : 1) * k).toFixed(4)), why: [x?.why, `👔 승우 매수 늘리기 ${res.am}번 ×${k}`].filter(Boolean).join(' · ') };
  });
  // 사기 직전: 그 사이 꺼짐·쉼·하루 한도면 안 삼 (기록만) · 산 것만 셈
  wrap('propose', async function (o, a) {
    const res = a[0], g = String(res?.am || '');
    if (AM_G.includes(g) && amMode(this.cfg) !== 'off') {
      const gt = amGate(this.cfg, g);
      if (gt !== 'live') { try { const row = amRowOf(g, res.pick, res.plan, this.cfg, Date.now()); if (row) amAddRow(row); } catch { /* 기록만 */ } try { this.ui?.say?.('GUARD', `👔 ${res.name || res.market}: 승우 매수 늘리기 ${g}번이 ${amToday() >= AM.dayCap ? `오늘 한도(${AM.dayCap}건)` : '연습 중'}이라 기록만 (안 삼)`); } catch { /* 말만 */ } return 'conf'; }
    } else if (AM_G.includes(g)) return 'conf'; // ⚙ 끔: 예전엔 안 샀을 후보
    const out = typeof o === 'function' ? await o.apply(this, a) : undefined;
    try { if (AM_G.includes(g) && (out === 'buy' || out === 'probe')) amTake(g, res.market, res.mno); } catch { /* 셈만 */ }
    return out;
  });
  // 🔧 검토: 꼬리표 매수가 회의 중 올라 ⏱ 회의 가격 대기·늦은 신호 대기 작전으로 바뀌면 작전엔 ×k·꼬리표·하루 한도가 안 따라감 → 대기로 안 바꿈 (🎲 lr·🎯 관문과 같은 방식: 조금 오르면 지금 사고 많이 오르면 안 삼)
  wrap('lateCheck', function (o, a) {
    if (typeof o !== 'function') return null;
    const res = a[0];
    if (res && AM_G.includes(String(res.am || ''))) { const a2 = [...a]; a2[1] = a2[1] ?? Date.now(); a2[2] = { ...(a2[2] || {}), noWait: true }; return o.apply(this, a2); }
    return o.apply(this, a);
  });
  wrap('buyStep', async function (o, a) {
    const out = typeof o === 'function' ? await o.apply(this, a) : undefined;
    try { const res = a[0]; for (const r of [res, ...(res?.others || [])]) if (r?.amW && r.decision !== 'BUY' && !r.acd && this.st?.reMeet?.market !== r.market) this.amAdd(r); } catch { /* 기록만 */ }
    return out;
  });
  const s0 = P.stop;
  if (typeof s0 === 'function') P.stop = function (...a) { const out = s0.apply(this, a); try { for (const x of [...(this.amOn || [])]) if (x.live && !x.done) this.amEnd(x, 'halt'); } catch { /* 멈춤 그대로 */ } return out; };
  const t0 = P.tick;
  if (typeof t0 === 'function') P.tick = async function (...a) { const out = await t0.apply(this, a); try { if (amMode(this.cfg) !== 'off' || (this.amOn || []).length) this.amTickE().catch?.(() => {}); } catch { /* 매매 그대로 */ } return out; };
  wrap('v175Tick', function (o, a) { const r = typeof o === 'function' ? o.apply(this, a) : null; try { amTick(this, a[0] ?? Date.now()); } catch { /* 기록만 */ } return r; });
}

// ── 요약 (순수 · 서버가 계산 → 폰) ─────────────────────────────────────────
// r: [항목, 오늘 산 수, 7일 산 수, 실전 거래 n, 평균, t, 상태(l·r·s·o·c), 쉼 끝, 연습 줄 오늘, 연습 채점 n, 연습 평균] · w: [[코인, 이름, 저항, 지지, 끝, 실전]] · d: [오늘 수, 한도, 다시 묻기, 한도]
export function amSum(cfg = {}, now = Date.now(), o = {}) {
  const st = amState(), mode = amMode(cfg), d0 = st.d[kstDay(now)] || {}, trades = Array.isArray(o.trades) ? o.trades : jTrades();
  const tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null, T = tagged(trades, tm), lg = amLog(), rows = amRows(), d7 = kstDay(now - 6 * DAY);
  const r = AM_G.map(g => {
    const x = st.it[g] || {}, S = amStat(T.filter(y => y.g === g && y.at >= (+x.from || 0)).slice(-AM.itN)), rest = amRest(g, now, st);
    const ph = mode === 'off' ? 'o' : rest ? 'r' : mode === 'shadow' ? 's' : amToday(now, st) >= AM.dayCap ? 'c' : 'l';
    const R = rows.filter(y => y.g === g), G = R.filter(y => fin(y.gr?.[1])).map(y => y.gr[1]);
    const until = Math.max(restOn(x, now) ? +x.rest.until : 0, restOn(st.g, now) ? +st.g.rest.until : 0);
    return [g, +d0.k?.[g] || 0, lg.filter(e => e.g === g && kstDay(e.at) >= d7).length, S.n, S.m, S.t, ph, until, R.filter(y => kstDay(y.at) === kstDay(now)).length, G.length, r3(mean(G))];
  });
  const w = (o.watches || amWatches(now)).filter(x => now <= +x.w.until).slice(0, AM.maxW).map(x => [x.m, String(x.n || x.m).slice(0, 20), +x.w.brk, +x.w.sup, +x.w.until, x.live ? 1 : 0, AM_G.includes(String(x.w.g)) ? String(x.w.g) : '4']);
  return { md: mode, r, w, d: [+d0.n || 0, AM.dayCap, +d0.rq || 0, AM.rqCap] };
}
const nOr = v => (v != null && v !== '' && fin(+v) ? +v : null);
const nn = v => Math.max(0, Math.round(+v || 0));
export function amIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.r)) return null;
  const r = M.r.slice(0, AM_G.length).filter(x => Array.isArray(x) && AM_G.includes(String(x[0]))).map(x => [String(x[0]), nn(x[1]), nn(x[2]), nn(x[3]), nOr(x[4]), nOr(x[5]), Object.keys(AM_PH).includes(x[6]) ? x[6] : 's', nn(x[7]), nn(x[8]), nn(x[9]), nOr(x[10])]);
  const w = (Array.isArray(M.w) ? M.w : []).slice(0, AM.maxW).filter(x => Array.isArray(x) && typeof x[0] === 'string').map(x => [x[0], String(x[1] || x[0]).slice(0, 20), nOr(x[2]), nOr(x[3]), nn(x[4]), x[5] ? 1 : 0, AM_G.includes(String(x[6])) ? String(x[6]) : '4']);
  const d = Array.isArray(M.d) ? M.d.slice(0, 4).map(nn) : [0, AM.dayCap, 0, AM.rqCap]; while (d.length < 4) d.push(0);
  return { md: ['live', 'shadow', 'off'].includes(M.md) ? M.md : 'live', r, w, d };
}
let slimV = null;
export function amSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${amMode(cfg)}|${cfg?.mode || ''}`;
  if (!o.force && slimV && slimV.key === key && now - slimV.at < 15e3 && now >= slimV.at) return slimV.v;
  let v = null; try { const s = amSum(cfg, now, o); v = JSON.stringify(s).length <= AM.slimMax ? s : null; } catch { v = null; }
  slimV = { at: now, key, v }; return v;
}
export function amLine(S, now = Date.now()) {
  if (!S) return '';
  if (S.md === 'off') return '👔 승우 매수 늘리기: ⚙ 끔 (예전 그대로)';
  const L = S.r.filter(x => x[6] === 'l').map(x => x[0]), R = S.r.filter(x => x[6] === 'r').map(x => x[0]);
  return `👔 승우 매수 늘리기${S.md === 'shadow' ? ' (⚙ 연습 · 기록만)' : ''}: 오늘 ${S.d[0]}/${S.d[1]}건 · 실전 ${L.length ? L.join('·') : '없음'}${R.length ? ` · 쉼 ${R.join('·')}` : ''} · 다시 묻기 ${S.d[2]}/${S.d[3]}${S.w.length ? ` · 조건 주문 ${S.w.length}개 (${S.w.map(x => `${x[1]} ${Math.max(0, Math.round((x[4] - now) / 60e3))}분`).join(', ')})` : ''}`;
}
export const amHtml = S => { try { const t = amLine(S); return t ? `<p class="note acemore">${esc(t)}</p>` : ''; } catch { return ''; } };
export const AM_RULE = `승우 관망·애매한 매수를 작게 삽니다: 1 저항 약함 ×0.5 · 4 저항 강함이면 ${AM.watchMin}분 조건 주문(저항+1틱 위 마감·거래량 ×${AM.brkVol} 또는 지지 줄까지 눌리면 바로 · ⚙ 조건 닿으면 그냥 삼 끄면 −${AM.band}% 띠 눌림 뒤 양봉) ×0.5 · 같은 코인 다른 작전이 있어도 먼저 닿은 쪽이 사고 나머지는 정리 · 5 승우 '작게 사기' ×0.3 · 2 확신 ${AM.lowGap}점 이내 모자람 ×0.25 · 3 숫자 없는 관망은 숫자표로 한 번 더 (하루 ${AM.rqCap}번) · 6 2등도 통과하면 ×0.5 · 7 다인이 매도벽 하나로 관망하면 4번과 같은 조건 주문 ×0.5 (걸 때·닿을 때 코드 리스크 팀). 하루 ${AM.dayCap}건까지 · 항목마다 최근 ${AM.itN}건 평균 − · t < ${AM.itT} 이면 그 항목 ${AM.offDays}일 연습 · 전체 ${AM.gN}건 평균 − · t < ${AM.gT} 이면 모두 ${AM.offDays}일 연습. 손절·예산·동시 보유·하루 손실·브레이커·공지·호가·BTC 급락 검사는 그대로.`;
export function amCard(S, srv = false, now = Date.now()) {
  if (srv && !S) return '<p class="empty">서버 값 기다리는 중</p>';
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [`<p class="note"><b>${esc(amLine(S, now))}</b></p>`];
  L.push(`<table class="sb"><tr><th>항목</th><th>산 수<br><small>오늘/7일</small></th><th>비용 뺀 평균<br><small>실전 거래</small></th><th>연습 줄<br><small>60분 채점</small></th><th>상태</th></tr>${S.r.map(x => `<tr><td>${x[0]} ${esc(AM_KO[x[0]])} <small>×${AM_K[x[0]]}</small></td><td>${x[1]}/${x[2]}</td><td class="${cls(x[4])}">${x[3] ? `${sg(x[4])} <small>${x[3]}건${x[5] != null ? ` · t ${x[5]}` : ''}</small>` : '—'}</td><td class="${cls(x[10])}">${x[9] ? `${sg(x[10])} <small>${x[9]}건</small>` : x[8] ? `<small>오늘 ${x[8]}줄</small>` : '—'}</td><td><small>${esc(AM_PH[x[6]] || x[6])}${x[6] === 'r' && x[7] ? ` ~${md(x[7])}` : ''}</small></td></tr>`).join('')}</table>`);
  L.push(S.w.length ? `<p class="note">⏳ 걸어 둔 조건 주문: ${S.w.map(x => `${x[6] === '7' ? '🧱 ' : ''}${esc(x[1])} ${won(x[2])}원 넘으면 · ${won(x[3])}원 눌리면 (${Math.max(0, Math.round((x[4] - now) / 60e3))}분 남음${x[5] ? '' : ' · 연습'})`).join(' / ')}</p>` : '<p class="note muted">⏳ 걸어 둔 조건 주문 없음</p>');
  L.push(`<p class="note">오늘 더 산 수 ${S.d[0]}/${S.d[1]} · 숫자표 다시 묻기 ${S.d[2]}/${S.d[3]}</p>`);
  L.push(`<p class="note muted">${esc(AM_RULE)}</p>`);
  return L.join('');
}
export function amKit(S) {
  if (!S) return ['—', '아직 없음'];
  if (S.md === 'off') return ['⚙ 끔', '예전 그대로'];
  const L = S.r.filter(x => x[6] === 'l').length;
  return [S.md === 'shadow' ? '연습' : `🟢 실전 ${L}/${AM_G.length}`, `오늘 ${S.d[0]}/${S.d[1]}건`];
}
