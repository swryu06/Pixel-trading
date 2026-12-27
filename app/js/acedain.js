// 📝 v228.124 👔📝 승우·다인 더 사기 6가지 (대표님 승인 6개 모두 · ⚙ aceMore 따라감: 'live'(기본) · 'shadow' 기록·채점만 · 'off' 예전 그대로)
//  왜: 회의가 다인 관망(승우 앞에서 멈춤)·승우 대기로 끝나는 일이 많음. 안전 규칙은 안 풀고, 근거 약한 관망만 리스크 위원회·승우에게 넘기거나 작게 삼
//   1 🤷 다인 '확신 낮음' 관망 (위험 칸 없음 · 코드+하이쿠 계획 · 매도벽만은 👔7번 몫) → 리스크 위원회 → 승우가 사면 ×0.3
//   2 📊 다인 관망 이유 종류별 채점 (매도벽 · 저항 · 확신 낮음 · 계획 안 맞음 · AI 위험 칸 하나씩) → 그때 샀다면 60분 비용 뺀 값이
//        n ≥ 30 · 3일 · 코인 8개 · 평균 > 0 · t > 1.5 · 앞뒤 절반 + · 🧮 심판 'dh:종류' → 그 종류는 ×0.5 로 리스크 위원회 → 승우 (안전 위험 종류는 안 풂)
//   3 🛣 강한 합의 고속도로: 분석 직원 6/6 (≥ 6/7) 산다 · 점수 ≥ 기준 + 1 · 안전 위험 없음 → 다인 계획 = 코드 계획만 (하이쿠 기다림 없음) → 리스크 → 승우 (승우가 정함)
//   4 🧱↓ 짧은 목표: 다인 관망이 매도벽·저항 하나뿐 → 목표 = 벽 − 1틱 · 손절 그대로 · 목표 ≥ 0.6% · 목표/손절 ≥ 1.5 · 3틱↑ · 코드 리스크 팀 통과 → ×0.7 로 리스크 → 승우 (안 되면 👔7번 조건 주문)
//   5 ⏳ 대기 작전 살리기: 대기 작전 결과(가격 옴·안 옴)와 안 온 작전을 그때 바로 샀다면(비용 뺌)을 셈 → 증명(n ≥ 20 · t > 1.5 · 🧮 'wp:miss')되면
//        타이밍 이유 관망 → 절반(×0.5)은 지금 · 절반은 작전 그대로 (작전 쪽도 ×0.5 · 합쳐서 원래 크기 넘지 않음)
//   6 🔧 유진 신호 교차 가점: 후보 코인에 10분 안 유진 신호(검사 통과)가 있었으면 점수 +0.3 · 연습(기록만) → 증명(n ≥ 20 · 평균 > 0 · t > 1.5 · 🧮 'xc:yj') → 실전 · 유진이 이미 보유면 없음
//  안전: 꼬리표 pos.ai.ad = '1'|'2'|'4'|'5' (크기 길) · ai.adF = 1 (3번) · ai.adX = 1 (6번) · 하루 이 길로 산 것 15건 (3번은 셈만) · 리스크 위원회·코드 바닥·감사·승우·손절·예산·공지·BTC 급락·호가 얇음은 그대로
//   ↩ 자동 복귀: 항목마다 최근 15건 비용 뺀 평균 < 0 · t < −1 → 그 항목 3일 연습 (기록만)
//  가벼운 모듈 (엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈)
import { load, save, srvView } from './store.js';
import { mbOutcome, tOf, kstDay } from './morebuy.js';
import { amTickSz, amRkWhy, AM_K } from './acemore.js';
import { RL_HARD, rlLiveSet, rlHits } from './risklearn.js';
import { refOk } from './labrf.js';
import { isTkPos } from './risk.js';

export const AD = Object.freeze({ st: 'aceDainSt', log: 'aceDainLog', bk: 'aceDainBook', dayCap: 15, itN: 15, itT: -1, offDays: 3, dedupMin: 60, days: 21, cap: 900, gradeMin: 65, maxAgeH: 16, perRun: 24, tickMs: 10 * 60e3, keepLog: 400, slimMax: 2400,
  dhN: 30, dhDays: 3, dhCoins: 8, dhT: 1.5, wpN: 20, wpT: 1.5, xcN: 20, xcT: 1.5, xcWin: 10 * 60e3, xcAdd: 0.3, fastK: 6, fastR: 6 / 7, fastGap: 1, tpMin: 0.6, rrMin: 1.5, tickMin: 3, spLo: 0.1, spHi: 3 });
export const AD_G = Object.freeze(['1', '2', '3', '4', '5', '6']);
export const AD_K = Object.freeze({ 1: 0.3, 2: 0.5, 3: 1, 4: 0.7, 5: 0.5, 6: 1 });
export const AD_KO = Object.freeze({ 1: '🤷 다인 확신 낮음 → 승우', 2: '📊 다인 관망 채점 → 풀기', 3: '🛣 강한 합의 고속도로', 4: '🧱↓ 짧은 목표', 5: '⏳ 대기 작전 절반 지금', 6: '🔧 유진 신호 +0.3' });
export const AD_PH = Object.freeze({ l: '실전', p: '증명 전', r: '쉼', s: '연습', o: '꺼짐', c: '오늘 한도' });
export const AD_CAPG = Object.freeze(['1', '2', '4', '5', '6']); // 하루 한도에 드는 항목 (3번은 원래 샀을 후보 · 셈만)
const TY_KO = { wall: '🧱 매도벽', res: '🧱 저항', mix0: '🤷 확신 낮음', mixd: '🔀 계획 안 맞음', wait: '⏳ 기다림' };
export const adTyKo = ty => TY_KO[ty] || (String(ty || '').startsWith('c:') ? `⚠ ${String(ty).slice(2)}` : String(ty || '?'));
const TIMING = ['chasing_top', 'resistance'];
const fin = Number.isFinite;
const DAY = 86400e3;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
const pxR = v => +(+v).toPrecision(8);
const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };
const codesOf = z => [...new Set((Array.isArray(z?.risk_codes) ? z.risk_codes : []).filter(x => typeof x === 'string' && x))];

export const adMode = cfg => (cfg?.aceMore === 'off' ? 'off' : cfg?.aceMore === 'shadow' ? 'shadow' : 'live');

// ── 상태 { it:{ g:{ rest:{until,at,n,m,t}, from } }, d:{ [KST 날짜]: { n, k:{g:n} } } } ─────
let ST = null;
const blank = () => ({ v: 1, it: {}, d: {} });
export function adState() {
  if (ST) return ST;
  try { const s = load(AD.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? { ...blank(), ...s } : blank(); } catch { ST = blank(); }
  for (const k of ['it', 'd']) if (!ST[k] || typeof ST[k] !== 'object' || Array.isArray(ST[k])) ST[k] = {};
  return ST;
}
let ENG = null; // 엔진 (6번 유진 신호 · 보유)
export const adSetEng = e => { ENG = e || null; };
export const _adReset = () => { ST = null; BK = null; ENG = null; PV.clear(); };
function stSave() { if (!ST) return; try { const ks = Object.keys(ST.d).sort(); for (const k of ks.slice(0, -8)) delete ST.d[k]; save(AD.st, ST); } catch { /* 저장 못 해도 매매 그대로 */ } }
const dayOf = (st, now) => { const d = (st.d[kstDay(now)] ||= { n: 0, k: {} }); d.k ||= {}; return d; };
export const adToday = (now = Date.now(), st = adState()) => +st.d?.[kstDay(now)]?.n || 0;
const restOn = (x, now) => !!x?.rest && fin(+x.rest.until) && now < +x.rest.until;
export const adRest = (g, now = Date.now(), st = adState()) => restOn(st.it?.[String(g)], now);
// 이 항목을 지금 실제로 하나: 'live' · 'shadow'(기록만: ⚙ 연습 · 쉼 · 하루 한도) · 'off' (증명은 따로: adLive2·adLive5·adLive6)
export function adGate(cfg, g, now = Date.now(), st = adState()) {
  g = String(g); const m = adMode(cfg); if (m === 'off' || !AD_G.includes(g)) return 'off';
  if (m === 'shadow' || adRest(g, now, st)) return 'shadow';
  return AD_CAPG.includes(g) && adToday(now, st) >= AD.dayCap ? 'shadow' : 'live';
}
export const adLog = () => { try { const a = load(AD.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
// 산 것 하나 (엔진 propose 가 'buy'·'probe') → 하루 수 (3번 빼고) · 기록
export function adTake(gs, m, now = Date.now()) {
  const L = [...new Set((Array.isArray(gs) ? gs : [gs]).map(String).filter(g => AD_G.includes(g)))]; if (!L.length) return;
  const st = adState(), d = dayOf(st, now);
  if (L.some(g => AD_CAPG.includes(g))) d.n = (+d.n || 0) + 1;
  for (const g of L) d.k[g] = (+d.k[g] || 0) + 1;
  stSave();
  try { const a = adLog(); for (const g of L) a.push({ at: now, g, m }); save(AD.log, a.slice(-AD.keepLog)); } catch { /* 기록만 */ }
}

// ── 연습·채점 줄 { g, m, at, px, hs, rt, sp, tp, k, ty?, b? } (60분 뒤 비용 빼고 · mbOutcome) ─────
let BK = null;
export function adRows() {
  if (BK) return BK;
  try { const s = load(AD.bk, null); BK = Array.isArray(s?.rows) ? s.rows.filter(r => r && AD_G.includes(r.g) && typeof r.m === 'string' && fin(r.at)) : []; } catch { BK = []; }
  return BK;
}
function bkSave(now = Date.now()) { const rows = adRows().filter(r => now - r.at <= AD.days * DAY && r.at <= now + 60e3).sort((a, b) => a.at - b.at).slice(-AD.cap); BK = rows; try { save(AD.bk, { v: 1, rows }); } catch { /* 기록만 */ } }
export function adAddRow(row, now = Date.now()) {
  if (!row || !AD_G.includes(row.g) || !row.m || !(row.px > 0)) return false;
  const rows = adRows();
  if (rows.some(r => r.g === row.g && r.m === row.m && (r.ty || '') === (row.ty || '') && Math.abs(r.at - row.at) < AD.dedupMin * 60e3)) return false;
  rows.push(row); bkSave(now); return true;
}
// 후보 → 줄 (값 × (1 + 반 스프레드))
export function adRowOf(g, pick, plan, cfg, now = Date.now(), o = {}) {
  const p0 = +(o.px ?? pick?.ticker?.price), sp0 = +pick?.book?.spreadPct, hs = fin(sp0) && sp0 > 0 ? sp0 / 2 : 0;
  if (!(p0 > 0) || !pick?.market) return null;
  const st = +plan?.stop_price, tg = +plan?.target_price;
  const sp = st > 0 && st < p0 ? (1 - st / p0) * 100 : +pick?.sim?.stopPct, tp = tg > p0 ? (tg / p0 - 1) * 100 : +pick?.sim?.targetPct;
  return { g: String(g), m: pick.market, at: now, px: pxR(p0 * (1 + hs / 100)), rt: r3(rtOf(cfg)), k: AD_K[g], ...(o.ty ? { ty: String(o.ty).slice(0, 24) } : {}), ...(hs > 0 ? { hs: r3(hs) } : {}), ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}) };
}
const addRow = (g, pick, plan, cfg, now, o) => { try { const r = adRowOf(g, pick, plan, cfg, now, o); return r ? adAddRow(r, now) : false; } catch { return false; } };
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
export async function adGrade(api, now = Date.now()) {
  const rows = adRows(); let n = 0; const byM = {};
  for (const r of rows) { if (r.gr || r.gx || now - r.at < AD.gradeMin * 60e3) continue; if (now - r.at > AD.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, AD.perRun)) {
    let cs; try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) { const g = mbOutcome(r, cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3)); if (g) { r.gr = g; n++; } }
  }
  if (n) bkSave(now);
  return n;
}

// ── 증명 (순수) · rows [{ m, at, v }] → { n, m, t, days, coins, h1, h2 } ────────
export function adStat(rows) {
  const xs = (rows || []).filter(r => r && fin(+r.v) && fin(+r.at)).sort((a, b) => a.at - b.at), v = xs.map(r => +r.v), n = v.length, h = Math.floor(n / 2);
  return { n, m: r3(mean(v)), t: tOf(v), days: new Set(xs.map(r => kstDay(r.at))).size, coins: new Set(xs.map(r => r.m).filter(Boolean)).size, h1: h ? r3(mean(v.slice(0, h))) : null, h2: n - h ? r3(mean(v.slice(h))) : null };
}
export const adPass = (S, P) => !!S && S.n >= P.n && S.days >= (P.d || 0) && S.coins >= (P.c || 0) && S.m > 0 && S.t != null && S.t > P.t && S.h1 > 0 && S.h2 > 0;
const PV = new Map(); // 마지막 판정 (카드용) id → { at, ok }
const proved = (id, own, rows, ko, now) => { let ok = false; if (own) { try { ok = refOk(id, () => ({ rows }), { ko, now }); } catch { ok = false; } } PV.set(id, { at: now, ok: !!ok }); return !!ok; };
// 2번 · 관망 이유 종류 (순수)
//  code 계획: 동헌 매도벽이 목표 바닥 아래 (d.hold · 위험 칸 없음) → 'wall'
//  섞은 계획(mx)·AI 계획: 위험 칸 없음 → 'mix0'(확신 낮음) · 코드 계획은 BUY 였음 → 'mixd'(계획 안 맞음) · 저항 하나 → 'res' · 다른 위험 하나 → 'c:<코드>' · 기다림(WAIT) → 'wait'
//  🛒 매수 늘리기가 이미 푼 관망(z.mb)·둘 이상 이유 → null
export function adHoldType(z, dp) {
  if (!z || !dp?.ok || z.mb || z.verdict === 'BUY' || z.verdict === 'AVOID') return null;
  if (dp.d?.decision === 'BUY') return null;
  const c = codesOf(z);
  if (z.wait) return 'wait';
  if (dp.code) return dp.d?.hold && !c.length ? 'wall' : null;
  if (!c.length) return dp.mx ? (dp.cdec === 'BUY' ? 'mixd' : 'mix0') : null;
  if (c.length === 1) return c[0] === 'resistance' ? 'res' : `c:${c[0]}`;
  return null;
}
// 안 푸는 종류: 기다림(꼭대기 추격) · 안전 위험 (RL_HARD: 공지·BTC 급락·호가 얇음·거래 없음·추격 …) · 다인 감사·한도
export const adHard = ty => !ty || ty === 'wait' || ['insp', 'orc', 'zocap'].includes(ty) || (String(ty).startsWith('c:') && RL_HARD.includes(String(ty).slice(2)));
export const adDhRows = (ty, rows = adRows()) => rows.filter(r => r.g === '2' && r.ty === ty && fin(r.gr?.[1])).map(r => ({ m: r.m, at: r.at, v: r.gr[1] }));
export const adDhStat = (ty, rows = adRows()) => adStat(adDhRows(ty, rows));
export function adLive2(ty, cfg, now = Date.now()) {
  if (adHard(ty)) return false;
  if (String(ty).startsWith('c:')) { try { if (rlLiveSet(cfg, now).has(String(ty).slice(2))) return false; } catch { /* 그대로 */ } } // 🛡 리스크팀 규칙 공부가 이미 푼 코드
  const rows = adDhRows(ty), S = adStat(rows);
  return proved(`dh:${ty}`, adPass(S, { n: AD.dhN, d: AD.dhDays, c: AD.dhCoins, t: AD.dhT }), rows, `📊 다인 관망 ${adTyKo(ty)}`.slice(0, 24), now);
}
// 5번 · 안 온 대기 작전을 그때 바로 샀다면 (waitLog: out 'exp' · 채점 now)
export const adWpRows = (list = null) => { const L = Array.isArray(list) ? list : (() => { try { const a = load('waitLog', []); return Array.isArray(a) ? a : []; } catch { return []; } })(); return L.filter(e => e && e.out === 'exp' && !e.ns && fin(+e.now) && fin(+e.at)).map(e => ({ m: e.m, at: e.at, v: +e.now })); };
export function adWpStat(list = null) {
  const L = Array.isArray(list) ? list : (() => { try { const a = load('waitLog', []); return Array.isArray(a) ? a : []; } catch { return []; } })();
  const own = L.filter(e => e && !e.ln), ended = own.filter(e => e.out && !['repl', 'trim', 'rm', 'off', 'dsw'].includes(e.out)), came = ended.filter(e => ['fill', 'buy'].includes(e.out)).length, exp = ended.filter(e => e.out === 'exp').length;
  return { ended: ended.length, came, exp, ...adStat(adWpRows(L)) };
}
export function adLive5(cfg, now = Date.now(), list = null) {
  const rows = adWpRows(list), S = adStat(rows);
  return proved('wp:miss', S.n >= AD.wpN && S.m > 0 && S.t != null && S.t > AD.wpT, rows, '⏳ 안 온 대기 작전', now);
}
// 6번 · 유진 신호 가점으로 기준을 넘었을 후보 (연습 줄 g '6')
export const adXcRows = (rows = adRows()) => rows.filter(r => r.g === '6' && fin(r.gr?.[1])).map(r => ({ m: r.m, at: r.at, v: r.gr[1] }));
export function adLive6(cfg, now = Date.now()) {
  const rows = adXcRows(), S = adStat(rows);
  return proved('xc:yj', S.n >= AD.xcN && S.m > 0 && S.t != null && S.t > AD.xcT, rows, '🔧 유진 신호 가점', now);
}

// ── 1·2·4·5 다인 관망 → 리스크 위원회·승우 (agents judge · 다인 계획 바로 뒤) ─────────
// 4번 짧은 목표 (순수): 벽 − 1틱 (또는 바로 위 저항 − 1틱) · 손절 그대로 → { plan, tp, sp, ticks, ok, why }
export function adShort(pick, dp, ty) {
  const px = +pick?.ticker?.price, stop = +dp?.plan?.stop_price; if (!(px > 0) || !(stop > 0 && stop < px)) return { ok: false, why: '값·손절 없음' };
  let lvl = ty === 'wall' ? +dp?.d?.hold?.v : NaN;
  if (!(lvl > px)) { const w = +pick?.tape?.askWall?.price; if (w > px) lvl = w; }
  if (!(lvl > px)) { const ru = Array.isArray(pick?.cf?.ru) ? pick.cf.ru.filter(x => Array.isArray(x) && +x[0] > px).map(x => +x[0]).sort((a, b) => a - b) : []; if (ru.length) lvl = ru[0]; }
  if (!(lvl > px)) return { ok: false, why: '벽 값 없음' };
  const tg = pxR(lvl - amTickSz(lvl)), tk = amTickSz(px), tp = (tg / px - 1) * 100, sp = (1 - stop / px) * 100, ticks = Math.floor((tg - px) / tk + 1e-9);
  const why = !(tp >= AD.tpMin - 1e-9) ? `목표 +${r3(tp)}% < ${AD.tpMin}%` : !(sp >= AD.spLo && sp <= AD.spHi) ? `손절 −${r3(sp)}% 범위 밖` : !(tp / sp >= AD.rrMin - 1e-9) ? `목표/손절 ${r3(tp / sp)} < ${AD.rrMin}` : ticks < AD.tickMin ? `${ticks}틱 < ${AD.tickMin}` : '';
  return { ok: !why, why, lvl: pxR(lvl), tp: r3(tp), sp: r3(sp), ticks, plan: { ...(dp.plan || {}), stop_price: stop, target_price: tg, adShort: 1 } };
}
// o: { z, dp, pick, cfg, risk(plan) → preRisk 결과, held, rmSoon, capOk, hv, now, io }
//  → { g, k, ty, plan?, warn, say } (실전 · 부른 쪽이 관망을 BUY 로 뒤집음) 또는 null (예전 그대로 → 👔7번 조건 주문 등)
export function adDain(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), pick = o.pick, dp = o.dp, nm = pick?.name || pick?.market || '';
  if (adMode(cfg) === 'off') return null;
  const ty = adHoldType(o.z, dp); if (!ty) return null;
  addRow('2', pick, dp?.plan, cfg, now, { ty }); // 2번 채점 줄 (관망마다 · 코인+종류 60분에 한 번)
  if (o.held || o.rmSoon || o.hv || o.cf) return null;
  const say = t => { try { o.io?.say?.('ACE', t); } catch { /* 말만 */ } };
  const rkOk = pl => { let rk = null; try { rk = o.risk ? o.risk(pl) : null; } catch { rk = null; } return { rk, why: amRkWhy(rk) }; };
  const go = (g, x = {}) => {
    if (o.capOk === false) { addRow(g, pick, x.plan || dp?.plan, cfg, now, { ty }); say(`📝 ${nm}: ${AD_KO[g]} 자리지만 오늘 승우 결재 한도라 기록만`); return null; }
    const k = AD_K[g], warn = `📝 ${AD_KO[g]} (${adTyKo(ty)}): 다인 관망 대신 리스크 위원회·승우가 정함 (사면 ×${k})`;
    const t = `📝 ${nm}: 다인 관망(${adTyKo(ty)}) → ${AD_KO[g]}${x.txt ? ` · ${x.txt}` : ''} → 리스크 위원회·승우에게 (사면 ×${k})`;
    say(t); return { g, k, ty, warn, say: t, ...(x.plan ? { plan: x.plan } : {}) };
  };
  const shadow = (g, plan, why = '') => { addRow(g, pick, plan || dp?.plan, cfg, now, { ty }); say(`📝👻 ${nm}: ${AD_KO[g]} (${adTyKo(ty)})${why ? ` · ${why}` : ''} → 연습이라 기록만 (60분 뒤 채점)`); };
  // 4 🧱↓ 짧은 목표
  if (ty === 'wall' || ty === 'res') {
    const S = adShort(pick, dp, ty);
    if (S.ok) {
      const R = rkOk(S.plan);
      if (!R.why) { const gt = adGate(cfg, '4', now); if (gt === 'live') return go('4', { plan: S.plan, txt: `목표 ${won(S.plan.target_price)}원(+${S.tp}% · 벽 ${won(S.lvl)}원 − 1틱) · 손절 −${S.sp}% · ${S.ticks}틱` }); if (gt === 'shadow') shadow('4', S.plan); }
    }
  }
  // 2 📊 증명된 관망 종류
  if (!adHard(ty) && adGate(cfg, '2', now) !== 'off' && adLive2(ty, cfg, now)) {
    const R = rkOk(dp?.plan);
    if (!R.why) { const gt = adGate(cfg, '2', now); if (gt === 'live') return go('2', { txt: '이 종류 관망은 기록상 막아 준 게 없음' }); shadow('2'); }
  }
  // 1 🤷 확신 낮음 · 계획 안 맞음 (위험 칸 없음)
  if (ty === 'mix0' || ty === 'mixd') {
    const R = rkOk(dp?.plan);
    if (!R.why) { const gt = adGate(cfg, '1', now); if (gt === 'live') return go('1'); if (gt === 'shadow') shadow('1'); }
  }
  // 5 ⏳ 타이밍 관망 (저항·기다림) → 절반 지금 · 절반 대기 작전
  if ((ty === 'res' || ty === 'wait') && o.sc !== false && adGate(cfg, '5', now) !== 'off' && adLive5(cfg, now)) {
    const R = rkOk(dp?.plan);
    if (!R.why) { const gt = adGate(cfg, '5', now); if (gt === 'live') return go('5', { txt: '절반은 지금 · 절반은 대기 작전' }); shadow('5'); }
  }
  return null;
}
// 승우 자리 5번 (순수 판정): 승우 타이밍 관망(저항·추격만) + 사전 검토 통과한 대기 작전 → 절반 지금
export function adWait5(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), a = o.a, w = o.w;
  if (adMode(cfg) === 'off' || !a || !w || o.sc === false || a.decision !== 'HOLD') return null;
  const c = codesOf(a); if (!c.length || !c.every(x => TIMING.includes(x))) return null;
  if (w.approved || w.dw || !(w.entry > 0)) return null;
  if (!adLive5(cfg, now)) return null;
  const gt = adGate(cfg, '5', now);
  if (gt !== 'live') { addRow('5', o.pick, o.plan, cfg, now, { ty: 'ace' }); return null; }
  return { g: '5', k: AD_K[5] };
}
export const adHalfWait = w => { if (w && typeof w === 'object') { w.sizeX = +(((+w.sizeX > 0 ? +w.sizeX : 1) * AD_K[5]).toFixed(4)); w.ad5 = 1; } return w; };

// ── 3 🛣 강한 합의 고속도로 (순수) · o: { cfg, cn(합의 · dirs), total(📐 뺀 합계), need, rk(코드 리스크 입력), hv, nw, now } ─────
export function adVote(cn) {
  if (!cn || typeof cn !== 'object' || !Array.isArray(cn.dirs)) return null;
  const ds = cn.dirs.filter(d => fin(d)); if (ds.length !== cn.dirs.length) return null;
  return { k: ds.filter(d => d > 0).length, nv: ds.filter(d => d !== 0).length };
}
export function adFast(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now();
  if (adGate(cfg, '3', now) !== 'live') return false;
  const v = adVote(o.cn); if (!v || v.k < AD.fastK || v.nv < 1 || v.k / v.nv < AD.fastR - 1e-9) return false;
  if (!(fin(+o.total) && fin(+o.need) && +o.total >= +o.need + AD.fastGap - 1e-9)) return false;
  if (o.hv || !o.rk) return false;
  let H = null; try { H = rlHits(o.rk); } catch { H = null; }
  if (!H || (H.rh || []).some(c => RL_HARD.includes(c) || ['notice', 'btc_drop', 'thin_book'].includes(c))) return false;
  return true;
}

// ── 6 🔧 유진 신호 교차 가점 ───────────────────────────────────────────
// 유진 신호 (검사 통과 · 그림자 되짚기 아님 · 호가 단위 통과) 10분 안
export function adSig(m, now = Date.now(), eng = ENG) {
  const R = eng?.__tk; if (!R || !m) return false;
  const lo = now - AD.xcWin;
  if ((R.sims || []).some(s => s && s.m === m && +s.a >= lo && +s.a <= now + 60e3 && !s.o && !(+s.k > 0))) return true;
  return (R.live || []).some(s => s && s.m === m && +s.at >= lo && +s.at <= now + 60e3);
}
export const adTkHeld = (m, eng = ENG) => { try { return (eng?.st?.positions || []).some(p => p?.market === m && isTkPos(p)); } catch { return false; } };
// board 줄을 고침 (실전: total += 0.3 · xcT 원래 합계 · xcA) → 고친 줄 []  · 연습: 줄 g '6' 만
//  o: { cfg, needB(b), skip(b), brake, pick(m), now }
export function adXc(board, o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), out = [];
  if (adMode(cfg) === 'off' || o.brake || !Array.isArray(board)) return out;
  const nb = b => (typeof o.needB === 'function' ? +o.needB(b) : +o.need);
  let live = null;
  for (const b of board) {
    if (!b || b.ai0 || b.cbA || b.hv || !fin(+b.total)) continue;
    const need = nb(b); if (!fin(need) || !(b.total < need && b.total + AD.xcAdd >= need - 1e-9)) continue;
    let sk = false; try { sk = !!o.skip?.(b); } catch { sk = true; } if (sk) continue;
    if (!adSig(b.market, now) || adTkHeld(b.market)) continue;
    if (live == null) live = adGate(cfg, '6', now) === 'live' && adLive6(cfg, now);
    if (live) { b.xcT = b.total; b.total = +(b.total + AD.xcAdd).toFixed(2); b.xcA = 1; out.push(b); }
    else { const p = o.pick?.(b.market); addRow('6', p || { market: b.market, ticker: { price: b.price } }, null, cfg, now); b.xcS = 1; }
  }
  return out;
}

// ── 꼬리표 (agents 마지막 return) ───────────────────────────────────────
// amPart: 👔 승우 매수 늘리기 꼬리표 { am, amK, ai } (없으면 {}) · o: { z, a, bh, adHw, xc, out }
//  둘 다면 크기 하나만 (×min) · am 은 지움 (두 s2SizeX 가 겹쳐 곱하지 않게 · 하루 한도 두 번 안 셈)
export function adTag(amPart = {}, o = {}) {
  const a = o.a; if (!a || a.decision !== 'BUY' || o.bh) return {};
  //  🔧 검토: 승우 자리 5번(adW)이면 늘 '5' (작전 ×0.5 와 합쳐 원래 크기 안 넘게) · 다인 자리 꼬리표(1·2·4)가 있으면 그 크기와 작은 값
  const zg = ['1', '2', '4', '5'].includes(String(o.z?.ad || '')) ? String(o.z.ad) : null, g = a.adW ? '5' : zg, F = !!o.adHw, X = !!o.xc;
  if (!g && !F && !X) return {};
  const ai = { ...((amPart && amPart.ai) || o.out?.ai || {}) }, res = {};
  if (g) {
    let k = AD_K[g]; if (zg && zg !== g) k = Math.min(k, AD_K[zg]); if (amPart?.am && +amPart.amK > 0) k = Math.min(k, +amPart.amK);
    res.ad = g; res.adK = k; ai.ad = g;
    if (amPart?.am) { res.am = undefined; res.amK = undefined; delete ai.am; }
  }
  if (F) { res.adF = 1; ai.adF = 1; }
  if (X) { res.adX = 1; ai.adX = 1; }
  return { ...res, ai };
}
const tagsOf = r => [...(AD_G.includes(String(r?.ad || '')) && String(r.ad) !== '3' && String(r.ad) !== '6' ? [String(r.ad)] : []), ...(r?.adF ? ['3'] : []), ...(r?.adX ? ['6'] : [])];

// ── 자동 복귀 (10분마다 · 닫힌 거래 trade.ai.ad · adF · adX) ─────────────────
const tagged = (trades, mode) => {
  const out = [];
  for (const t of trades || []) {
    if (!t || t.gone || t.mode === 'hand' || (mode && (t.mode || 'dry') !== mode) || !fin(+t.pct)) continue;
    const at = Date.parse(t.at || t.opened); if (!fin(at)) continue;
    for (const g of tagsOf(t.ai || {})) out.push({ g, at, v: +t.pct });
  }
  return out.sort((a, b) => a.at - b.at);
};
export const adTagged = tagged;
export function adStep(cfg, trades = [], now = Date.now()) {
  if (adMode(cfg) === 'off') return [];
  const st = adState(), says = [], tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null, T = tagged(trades, tm);
  let ch = false;
  for (const g of AD_G) {
    const x = (st.it[g] ||= {});
    if (x.rest && !restOn(x, now)) { x.from = +x.rest.until; delete x.rest; ch = true; says.push(`📝 ${g}번(${AD_KO[g]}): ${AD.offDays}일 연습 끝 → 다시 실전 (그 뒤 거래만 셈)`); continue; }
    if (restOn(x, now)) continue;
    const v = T.filter(y => y.g === g && y.at >= (+x.from || 0)).slice(-AD.itN).map(y => y.v), n = v.length, m = r3(mean(v)), t = tOf(v);
    if (n >= AD.itN && m < 0 && t != null && t < AD.itT) { const until = now + AD.offDays * DAY; x.rest = { until, at: now, n, m, t }; ch = true; says.push(`↩ 📝 ${g}번(${AD_KO[g]})으로 산 최근 ${n}건 평균 ${sg(m)} (t ${t}) → 그 항목만 ${AD.offDays}일 연습 (기록만 · ${md(until)} 뒤 다시)`); }
  }
  if (ch) stSave();
  return says;
}
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
let gBusy = null;
export function adTick(eng, now = Date.now()) {
  if (eng) ENG = eng;
  const cfg = eng?.cfg || {}; if (adMode(cfg) === 'off' || gBusy || srvView()) return null;
  if (now - (eng.adGrAt || 0) < AD.tickMs && now >= (eng.adGrAt || 0)) return null;
  eng.adGrAt = now;
  gBusy = (async () => {
    try { if (eng.api?.candles) await adGrade(eng.api, now); } catch { /* 채점 못 해도 그대로 */ }
    let says = []; try { says = adStep(cfg, jTrades(), now); } catch { says = []; }
    for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } }
  })().catch(() => null).finally(() => { gBusy = null; });
  return gBusy;
}

// ── 엔진 설치 (simpass installSp 자리 · engine.js 안 바꿈 · 어떤 오류도 매매로 안 던짐) ─────
export function adInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.adInst) return;
  P.adInst = 1;
  const wrap = (k, fn) => { const o = P[k]; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 크기: adK (0~1) → mult (👔 amK 와 같은 자리 · 꼬리표가 둘이면 adTag 가 하나로 합침)
  wrap('s2SizeX', function (o, a) {
    const x = typeof o === 'function' ? o.apply(this, a) : null, res = a[0], k = +res?.adK;
    if (!(k > 0 && k < 1) || !['1', '2', '4', '5'].includes(String(res?.ad || ''))) return x;
    return { m: +(((x?.m > 0 ? x.m : 1) * k).toFixed(4)), why: [x?.why, `📝 ${AD_KO[res.ad]} ×${k}`].filter(Boolean).join(' · ') };
  });
  // 사기 직전: 그 사이 꺼짐·쉼·하루 한도면 안 삼 (기록만) · 산 것만 셈
  wrap('propose', async function (o, a) {
    const res = a[0], tg = tagsOf(res || {}), gs = tg.filter(g => AD_CAPG.includes(g));
    try { ENG = this; } catch { /* 그대로 */ }
    if (gs.length) {
      if (adMode(this.cfg) === 'off') return 'conf'; // ⚙ 끔: 예전엔 안 샀을 후보
      const bad = gs.find(g => adGate(this.cfg, g) !== 'live');
      if (bad) { try { const row = adRowOf(bad, res.pick, res.plan, this.cfg, Date.now()); if (row) adAddRow(row); } catch { /* 기록만 */ } try { this.ui?.say?.('GUARD', `📝 ${res.name || res.market}: ${AD_KO[bad]}이 ${adToday() >= AD.dayCap ? `오늘 한도(${AD.dayCap}건)` : '연습 중'}이라 기록만 (안 삼)`); } catch { /* 말만 */ } return 'conf'; }
    }
    const out = typeof o === 'function' ? await o.apply(this, a) : undefined;
    try { if (tg.length && (out === 'buy' || out === 'probe')) adTake(tg, res.market); } catch { /* 셈만 */ }
    return out;
  });
  // 꼬리표 매수가 회의 중 올라 대기 작전으로 바뀌면 ×k·꼬리표가 안 따라감 → 대기로 안 바꿈 (👔 am 과 같은 방식)
  wrap('lateCheck', function (o, a) {
    if (typeof o !== 'function') return null;
    const res = a[0];
    if (res && ['1', '2', '4', '5'].includes(String(res.ad || ''))) { const a2 = [...a]; a2[1] = a2[1] ?? Date.now(); a2[2] = { ...(a2[2] || {}), noWait: true }; return o.apply(this, a2); }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) { const r = typeof o === 'function' ? o.apply(this, a) : null; try { adTick(this, a[0] ?? Date.now()); } catch { /* 기록만 */ } return r; });
}

// ── 요약 (순수 · 서버가 계산 → 폰) ─────────────────────────────────────────
// r: [항목, 오늘 산 수, 7일 산 수, 실전 거래 n, 평균, t, 상태, 쉼 끝, 연습 줄 오늘, 채점 n, 채점 평균]
// ty: [[종류, n, 평균, t, 코인 수, 날 수, 실전 1 · 안 풂 2 · 0]] · wp: [끝난 작전, 가격 옴, 안 옴, 안 옴 채점, 그때 샀다면 평균, t] · d: [오늘, 한도]
export function adSum(cfg = {}, now = Date.now(), o = {}) {
  const st = adState(), mode = adMode(cfg), d0 = st.d[kstDay(now)] || {}, trades = Array.isArray(o.trades) ? o.trades : jTrades();
  const tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null, T = tagged(trades, tm), lg = adLog(), rows = adRows(), d7 = kstDay(now - 6 * DAY);
  const pv = id => !!PV.get(id)?.ok;
  const tys = [...new Set(rows.filter(r => r.g === '2' && r.ty).map(r => r.ty))].slice(0, 12);
  const ty = tys.map(t => { const S = adDhStat(t, rows); return [t, S.n, S.m, S.t, S.coins, S.days, adHard(t) ? 2 : pv(`dh:${t}`) ? 1 : 0]; });
  const W = adWpStat(o.waitLog || null);
  const own = (id, ok) => (PV.has(id) ? pv(id) : ok); // 아직 판정 전이면 자기 기준만 (🧮 심판은 쓸 때 봄)
  const X6 = adStat(adXcRows(rows));
  const proof = { 2: ty.some(x => x[6] === 1), 5: own('wp:miss', W.n >= AD.wpN && W.m > 0 && W.t > AD.wpT), 6: own('xc:yj', X6.n >= AD.xcN && X6.m > 0 && X6.t > AD.xcT) };
  const r = AD_G.map(g => {
    const x = st.it[g] || {}, v = T.filter(y => y.g === g && y.at >= (+x.from || 0)).slice(-AD.itN).map(y => y.v), rest = adRest(g, now, st);
    const ph = mode === 'off' ? 'o' : rest ? 'r' : mode === 'shadow' ? 's' : AD_CAPG.includes(g) && adToday(now, st) >= AD.dayCap ? 'c' : (g in proof) && !proof[g] ? 'p' : 'l';
    const R = rows.filter(y => y.g === g), G = R.filter(y => fin(y.gr?.[1])).map(y => y.gr[1]);
    return [g, +d0.k?.[g] || 0, lg.filter(e => e.g === g && kstDay(e.at) >= d7).length, v.length, r3(mean(v)), tOf(v), ph, restOn(x, now) ? +x.rest.until : 0, R.filter(y => kstDay(y.at) === kstDay(now)).length, G.length, r3(mean(G))];
  });
  return { md: mode, r, ty, wp: [W.ended, W.came, W.exp, W.n, W.m, W.t], d: [+d0.n || 0, AD.dayCap] };
}
const nOr = v => (v != null && v !== '' && fin(+v) ? +v : null);
const nn = v => Math.max(0, Math.round(+v || 0));
export function adIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.r)) return null;
  const r = M.r.slice(0, AD_G.length).filter(x => Array.isArray(x) && AD_G.includes(String(x[0]))).map(x => [String(x[0]), nn(x[1]), nn(x[2]), nn(x[3]), nOr(x[4]), nOr(x[5]), Object.keys(AD_PH).includes(x[6]) ? x[6] : 's', nn(x[7]), nn(x[8]), nn(x[9]), nOr(x[10])]);
  const ty = (Array.isArray(M.ty) ? M.ty : []).slice(0, 12).filter(x => Array.isArray(x) && typeof x[0] === 'string').map(x => [String(x[0]).slice(0, 24), nn(x[1]), nOr(x[2]), nOr(x[3]), nn(x[4]), nn(x[5]), [0, 1, 2].includes(+x[6]) ? +x[6] : 0]);
  const w = Array.isArray(M.wp) ? M.wp : [];
  const wp = [nn(w[0]), nn(w[1]), nn(w[2]), nn(w[3]), nOr(w[4]), nOr(w[5])];
  const d = Array.isArray(M.d) ? [nn(M.d[0]), nn(M.d[1]) || AD.dayCap] : [0, AD.dayCap];
  return { md: ['live', 'shadow', 'off'].includes(M.md) ? M.md : 'live', r, ty, wp, d };
}
let slimV = null;
export function adSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${adMode(cfg)}|${cfg?.mode || ''}`;
  if (!o.force && slimV && slimV.key === key && now - slimV.at < 15e3 && now >= slimV.at) return slimV.v;
  let v = null; try { const s = adSum(cfg, now, o); v = JSON.stringify(s).length <= AD.slimMax ? s : null; } catch { v = null; }
  slimV = { at: now, key, v }; return v;
}
export function adLine(S) {
  if (!S) return '';
  if (S.md === 'off') return '📝 다인·승우 더 사기: ⚙ 끔 (예전 그대로)';
  const L = S.r.filter(x => x[6] === 'l').map(x => x[0]), P = S.r.filter(x => x[6] === 'p').map(x => x[0]), R = S.r.filter(x => x[6] === 'r').map(x => x[0]);
  return `📝 다인·승우 더 사기${S.md === 'shadow' ? ' (⚙ 연습 · 기록만)' : ''}: 오늘 ${S.d[0]}/${S.d[1]}건 · 실전 ${L.length ? L.join('·') : '없음'}${P.length ? ` · 증명 전 ${P.join('·')}` : ''}${R.length ? ` · 쉼 ${R.join('·')}` : ''}`;
}
export const AD_RULE = `다인 관망·승우 대기를 리스크 위원회·승우에게 넘기거나 작게 삽니다: 1 다인 확신 낮음(위험 칸 없음) ×0.3 · 2 관망 이유 종류별 채점이 증명되면(n ≥ ${AD.dhN} · ${AD.dhDays}일 · 코인 ${AD.dhCoins}개 · t > ${AD.dhT}) ×0.5 (안전 위험은 안 풂) · 3 분석 직원 6/6 산다 · 기준 +${AD.fastGap} → 다인 코드 계획만 (빨리) · 4 매도벽 − 1틱 짧은 목표 (≥ ${AD.tpMin}% · 목표/손절 ≥ ${AD.rrMin} · ${AD.tickMin}틱) ×0.7 · 5 안 온 대기 작전이 증명되면(n ≥ ${AD.wpN} · t > ${AD.wpT}) 절반 지금 · 절반 대기 · 6 유진 신호 10분 안 +${AD.xcAdd}점 (연습 → 증명 n ≥ ${AD.xcN}). 하루 ${AD.dayCap}건 · 항목마다 최근 ${AD.itN}건 평균 − · t < ${AD.itT} 이면 ${AD.offDays}일 연습. 리스크 위원회·감사·승우·손절·예산·공지·호가·BTC 급락 검사는 그대로.`;
export function adCard(S, srv = false) {
  const H = '<h3>📝 다인·승우 더 사기</h3>';
  if (srv && !S) return `${H}<p class="empty">서버 값 기다리는 중</p>`;
  if (!S) return `${H}<p class="empty">아직 기록이 없어요</p>`;
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [H, `<p class="note"><b>${esc(adLine(S))}</b></p>`];
  L.push(`<table class="sb"><tr><th>항목</th><th>산 수<br><small>오늘/7일</small></th><th>비용 뺀 평균<br><small>실전 거래</small></th><th>연습 줄<br><small>60분 채점</small></th><th>상태</th></tr>${S.r.map(x => `<tr><td>${x[0]} ${esc(AD_KO[x[0]])}${AD_K[x[0]] < 1 ? ` <small>×${AD_K[x[0]]}</small>` : ''}</td><td>${x[1]}/${x[2]}</td><td class="${cls(x[4])}">${x[3] ? `${sg(x[4])} <small>${x[3]}건${x[5] != null ? ` · t ${x[5]}` : ''}</small>` : '—'}</td><td class="${cls(x[10])}">${x[9] ? `${sg(x[10])} <small>${x[9]}건</small>` : x[8] ? `<small>오늘 ${x[8]}줄</small>` : '—'}</td><td><small>${esc(AD_PH[x[6]] || x[6])}${x[6] === 'r' && x[7] ? ` ~${md(x[7])}` : ''}</small></td></tr>`).join('')}</table>`);
  L.push(S.ty.length ? `<p class="note">📊 다인 관망 종류별 (그때 샀다면 60분 · 비용 뺌): ${S.ty.map(x => `${esc(adTyKo(x[0]))} ${x[1]}건 ${sg(x[2])}${x[3] != null ? ` t ${x[3]}` : ''} · 코인 ${x[4]} · ${x[5]}일${x[6] === 1 ? ' ✅ 풂' : x[6] === 2 ? ' 🔒 안 풂' : ''}`).join(' / ')}</p>` : '<p class="note muted">📊 다인 관망 종류별 채점: 아직 없음</p>');
  const w = S.wp; L.push(`<p class="note">⏳ 대기 작전: 끝난 ${w[0]}개 · 가격 옴 ${w[1]}개${w[0] ? ` (${Math.round(w[1] / w[0] * 100)}%)` : ''} · 안 옴 ${w[2]}개 · 안 온 작전을 그때 샀다면 ${w[3] ? `${sg(w[4])} (${w[3]}건${w[5] != null ? ` · t ${w[5]}` : ''})` : '—'}</p>`);
  L.push(`<p class="note muted">${esc(AD_RULE)}</p>`);
  return L.join('');
}
