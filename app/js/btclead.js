// 🔗 v228.69 비트코인 따라잡기 (빗썸 자료만 · AI 0원 · 그림자 먼저 → 증명되면 작게 실전 · 자동 되돌리기)
//  ① 배우기: 코인마다 1분봉으로 'BTC 가 t 분에 오르면 그 코인이 t+1~t+5 분에 따라 오르나' (늦은 베타 · 상관) · 지수 가중 반감 7일 · 14일까지 거꾸로 채움
//     2분마다: BTC 최신 1번 + 코인 2개 최신 + 거꾸로 2걸음 (BTC·코인 같은 시각) → 요청 7번 / 2분 이하
//     미래 보기 막기: 5분 뒤 값이 이미 있는 봉만 셈 (받은 봉 끝 − 5분까지)
//  ② 신호: 1분 전체 시세(eng.polls · 새 요청 0) 로 BTC 1분 +0.4%↑ 또는 3분 +0.7%↑ (15분에 한 번)
//     → 늦은 베타 > 0 · 상관 > 0 · 기대(베타 × BTC) ≥ 왕복 비용 × 2 · 아직 안 따라옴(같은 구간 등락 ≤ 기대의 30%) 인 코인 2개
//  ③ 그림자: 그 값에 샀다고 적고 (손절·목표 = 스캘핑 계획 scalpPlan · 손절 1.2% 상한) → 65분 뒤 1분봉 실제 길로 채점 (수수료 0.04 + 미끄러짐 0.05 · 양쪽)
//  ④ 증명: 채점 30줄↑ · 평균 > 0 · 신호(묶음)별 t > 2 → ⚙ 'auto' 면 📢📦 코드 매수 길(codeBuy · 잠금·모든 확인 그대로) · 첫 20번 ×0.5
//  ⑤ 되돌리기: 실전 최근 20번(5번↑) 손익 % 합 < 0 → 3일 그림자만
import { refLive } from './labrf.js'; // 🧮 v228.92 증명 심판
import { normCandles } from './ta.js';
import { scalpPlan, SCALP } from './sim.js';
import { sizePlan } from './risk.js';
import { isStable, laneWarn } from './market.js';
import { kstTo } from './entry.js';
import { depthOf } from './thincoin.js';
import * as J from './journal.js';
import * as S from './store.js';

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
export const BL = Object.freeze({
  key: 'btcLeadSt', via: 'btclead', r1: 0.4, r3: 0.7, coolMs: 15 * 60e3, freshMs: 90e3, lagN: 5, halfMs: 7 * 86400e3, backMs: 14 * 86400e3,
  updMs: 120e3, updN: 2, backN: 2, maxCoins: 60, minN: 1000, minCorr: 0.03, expK: 2, followK: 0.3, top: 2,
  feePct: 0.04, slipPct: 0.05, gradeMin: 65, maxMin: 60, perGrade: 3, keep: 400, proofN: 30, tMin: 2,
  halfN: 20, half: 0.5, revN: 20, revMin: 5, offMs: 3 * 86400e3, maxDay: 6, maxOpen: 1,
});
try { J.ENTRY_LABEL[BL.via] = '🔗 비트코인 따라잡기'; } catch { /* 이름표 */ }
export const blRt = (P = BL) => r3(2 * (P.feePct + P.slipPct)); // 왕복 비용 % (0.18)
export const blMode = cfg => (cfg?.btcLead === 'off' ? 'off' : cfg?.btcLead === 'shadow' ? 'shadow' : 'auto');
const barsMs = raw => normCandles(Array.isArray(raw) ? raw : []).map(b => ({ ...b, ms: Date.parse(String(b.t || '').slice(0, 19) + '+09:00') })).filter(b => fin(b.ms) && b.close > 0).sort((a, b) => a.ms - b.ms);

// ── ① 배우기 (순수): 시각 무게 (기준 R · 반감 halfMs) 합 { sw, sx, sy, sxx, sxy, syy, n, R, lo, hi, atr1 }
//  btc · alt: [{ ms, close, high, low }] 오름차순 · upTo: 이 시각까지의 값만 씀 (보통 받은 봉의 마지막)
export function blLearn(st, btc, alt, P = BL) {
  const s = { sw: 0, sx: 0, sy: 0, sxx: 0, sxy: 0, syy: 0, n: 0, R: 0, lo: 0, hi: 0, ...(st || {}) };
  if (!btc?.length || !alt?.length) return s;
  const bm = new Map(btc.map(b => [b.ms, b.close]));
  const end = Math.min(btc.at(-1).ms, alt.at(-1).ms); // 둘 다 있는 마지막 분
  const ams = alt.map(b => b.ms);
  const closeAt = u => { // u 시각 코인 값 (거래 없는 분은 앞 값 · 10분 넘게 비면 모름)
    let lo = 0, hi = ams.length - 1, k = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (ams[mid] <= u) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    return k >= 0 && u - ams[k] <= 10 * 60e3 ? alt[k].close : null;
  };
  const decay = d => Math.pow(0.5, d / P.halfMs);
  for (const b of btc) {
    const t = b.ms;
    if (t + P.lagN * 60e3 > end) break; // 🔒 미래 보기 막기: 5분 뒤 값이 아직 없는 분은 안 셈
    if (s.n && t >= s.lo && t <= s.hi) continue; // 이미 셈
    const p0 = bm.get(t - 60e3); if (!(p0 > 0)) continue;
    const a0 = closeAt(t), a5 = closeAt(t + P.lagN * 60e3); if (!(a0 > 0) || !(a5 > 0)) continue;
    const x = (b.close / p0 - 1) * 100, y = (a5 / a0 - 1) * 100;
    if (!fin(x) || !fin(y) || Math.abs(y) > 30) continue;
    if (t > s.R) { const k = decay(t - s.R); for (const f of ['sw', 'sx', 'sy', 'sxx', 'sxy', 'syy']) s[f] *= k; s.R = t; }
    const w = decay(s.R - t);
    s.sw += w; s.sx += w * x; s.sy += w * y; s.sxx += w * x * x; s.sxy += w * x * y; s.syy += w * y * y; s.n++;
    s.lo = s.lo ? Math.min(s.lo, t) : t; s.hi = Math.max(s.hi, t);
  }
  const tr = alt.slice(-30).map(b => (b.high - b.low) / b.close * 100).filter(fin);
  if (tr.length) s.atr1 = r3(tr.reduce((a, b) => a + b, 0) / tr.length);
  return s;
}
// 늦은 베타 · 상관
export function blBeta(s) {
  if (!s || !(s.sw > 0) || !(s.n > 1)) return null;
  const mx = s.sx / s.sw, my = s.sy / s.sw, vx = s.sxx / s.sw - mx * mx, vy = s.syy / s.sw - my * my, cv = s.sxy / s.sw - mx * my;
  if (!(vx > 1e-12) || !(vy > 1e-12)) return null;
  return { beta: r3(cv / vx), corr: r3(cv / Math.sqrt(vx * vy)), n: s.n };
}

// ── ② 신호 (순수): polls [{ at, px:{m:값} }] → { r1, r3, last, p1, p3 } | null
export function blBtcMove(polls, now = Date.now(), P = BL) {
  const last = polls?.at?.(-1); if (!last || now - last.at > P.freshMs || !(last.px?.['KRW-BTC'] > 0)) return null;
  const back = (lo, hi) => [...polls].reverse().find(x => last.at - x.at >= lo && last.at - x.at <= hi && x.px?.['KRW-BTC'] > 0) || null;
  const p1 = back(40e3, 100e3), p3 = back(150e3, 230e3), b = last.px['KRW-BTC'];
  const r1 = p1 ? r2((b / p1.px['KRW-BTC'] - 1) * 100) : null, r3v = p3 ? r2((b / p3.px['KRW-BTC'] - 1) * 100) : null;
  if (r1 == null && r3v == null) return null;
  return { r1, r3: r3v, last, p1, p3, hit: (r1 != null && r1 >= P.r1) || (r3v != null && r3v >= P.r3) };
}
// 덜 따라온 코인 고르기 (순수) → [{ m, px, beta, corr, exp, alt, gap }]
export function blPick(stats, mv, skip = () => false, P = BL) {
  if (!mv?.hit) return [];
  const useR3 = mv.r3 != null && mv.r3 >= P.r3, from = useR3 ? mv.p3 : mv.p1, btc = useR3 ? mv.r3 : mv.r1, rt = blRt(P), out = [];
  for (const [m, s] of Object.entries(stats || {})) {
    if (m === 'KRW-BTC' || isStable(m) || skip(m)) continue;
    const b = blBeta(s); if (!b || b.n < P.minN || !(b.beta > 0) || !(b.corr >= P.minCorr)) continue;
    const p = mv.last.px?.[m], q = from?.px?.[m]; if (!(p > 0) || !(q > 0)) continue;
    const exp = r3(b.beta * btc), alt = r3((p / q - 1) * 100);
    if (!(exp >= P.expK * rt)) continue; // 비용을 넘을 만큼 따라와야
    if (!(alt <= P.followK * exp)) continue; // 이미 따라왔으면 안 셈
    out.push({ m, px: p, beta: b.beta, corr: b.corr, exp, alt, gap: r3(exp - alt), atr1: s.atr1 ?? null, btc, w: useR3 ? 3 : 1 });
  }
  return out.sort((a, b) => b.gap - a.gap).slice(0, P.top);
}
// 그림자 손절·목표 (스캘핑 계획 · 5분 ATR ≈ 1분 ATR × √5)
export function blPlan(atr1, P = BL) {
  const a5 = fin(+atr1) && atr1 > 0 ? atr1 * Math.sqrt(5) : 0.4, pl = scalpPlan(a5, blRt(P));
  return { stopPct: r2(Math.min(pl.stopPct, SCALP.stopMax)), targetPct: r2(pl.targetPct) };
}

// ── ③ 채점 (순수): 산 뒤 시작한 1분봉만 · 손절 먼저 · 목표 · 60분 → 비용 뺀 %
export function blGrade(bars, row, P = BL) {
  const xs = (bars || []).filter(b => b.ms >= row.at); // 🔒 산 시각 전 값이 안 섞이게
  if (xs.length < 10) return null;
  const e = +row.px, stop = e * (1 - row.stopPct / 100), tg = e * (1 + row.targetPct / 100);
  let out = null;
  for (const b of xs) {
    if (b.ms - row.at >= P.maxMin * 60e3) { out = b.open > 0 ? b.open : b.close; break; }
    if (b.low <= stop) { out = Math.min(stop, b.open > 0 ? b.open : stop); break; }
    if (b.high >= tg) { out = tg; break; }
  }
  if (out == null) { if (xs.at(-1).ms - row.at < (P.maxMin - 1) * 60e3) return null; out = xs.at(-1).close; }
  return r3((out / e - 1) * 100 - blRt(P));
}
// 채점할 줄 (순수): 안 채점 · 포기 안 함 · 다시 볼 때 됨 · 앞에서 3줄
export const blDue = (rows, now = Date.now(), P = BL) => (rows || []).filter(r => r.net == null && !r.x && !(+r.nt > now) && now - r.at >= P.gradeMin * 60e3).slice(0, P.perGrade);
// 채점 실패 (순수): 10분 뒤 다시 · 3번 또는 16시간 지나면 포기 (x=1 · 뒤 줄이 막히지 않게)
export function blMiss(r, now = Date.now()) { r.tn = (+r.tn || 0) + 1; r.nt = now + 10 * 60e3; if (r.tn >= 3 || now - r.at > 16 * 3600e3) r.x = 1; return r; }
// ── ④ 증명 (순수): 줄 ≥ 30 · 평균 > 0 · 신호 묶음 평균들의 t > 2
export function blProof(rows, P = BL) {
  const g = (rows || []).filter(r => fin(r?.net)), n = g.length;
  const mean = n ? g.reduce((s, r) => s + r.net, 0) / n : null;
  // 묶음: 채점 길(maxMin 분)이 겹치는 신호는 한 묶음 (첫 신호부터 maxMin 안) → 같은 상승에 걸친 줄을 따로 세지 않음
  const ev = []; let cur = null;
  for (const r of [...g].sort((a, b) => +(a.ev ?? a.at) - +(b.ev ?? b.at))) { const k = +(r.ev ?? r.at); if (!cur || !(k - cur.t0 < P.maxMin * 60e3)) { cur = { t0: k, s: 0, k: 0 }; ev.push(cur); } cur.s += r.net; cur.k++; }
  const cs = ev.map(c => c.s / c.k), en = cs.length, cm = en ? cs.reduce((a, b) => a + b, 0) / en : 0;
  const sd = en > 1 ? Math.sqrt(cs.reduce((a, b) => a + (b - cm) ** 2, 0) / (en - 1)) : 0, t = en > 1 && sd > 1e-12 ? r2(cm / (sd / Math.sqrt(en))) : 0;
  let why = '', ok = false;
  if (n < P.proofN) why = `${n}/${P.proofN}줄`;
  else if (!(mean > 0)) why = `평균 ${r3(mean)}% ≤ 0`;
  else if (!(t > P.tMin)) why = `t ${t} ≤ ${P.tMin} (${en}묶음)`;
  else { ok = true; why = `${n}줄 평균 +${r3(mean)}% · t ${t}`; }
  return { n, ev: en, mean: mean == null ? null : r3(mean), t, ok, why };
}
// 실전 거래 (일지 via btclead · 실전만)
export const blLive = (trades = []) => (trades || []).filter(t => t?.via === BL.via && t.mode === 'live' && fin(+t.pct));
// ⑤ 되돌리기 (순수): 지난 되돌림 뒤 실전 최근 20번 (5번↑) 합 < 0 → 3일 그림자
export function blRevert(st, trades, now = Date.now(), P = BL) {
  if (+st?.off > now) return null;
  const xs = blLive(trades).filter(t => (Date.parse(t.at) || 0) > (+st?.ra || 0)).slice(-P.revN);
  if (xs.length < P.revMin) return null;
  const sum = r2(xs.reduce((s, t) => s + +t.pct, 0));
  return sum < 0 ? { off: now + P.offMs, ra: now, sum, n: xs.length } : null;
}
export const blSizeK = (trades, P = BL) => (blLive(trades).length < P.halfN ? P.half : 1);
// 지금 단계: 'off' | 'shadow' | 'rest' (되돌림 3일) | 'live'
export function blStage(cfg, st, now = Date.now()) {
  const md = blMode(cfg); if (md === 'off') return 'off';
  if (+st?.off > now) return 'rest';
  if (md !== 'auto') return 'shadow';
  const P = blProof(st?.rows);
  return refLive('btcLead', P.ok, () => ({ t: P.t, df: P.ev - 1, n: P.n, rows: (st?.rows || []).filter(r => fin(r?.net)).map(r => ({ m: r.m, at: r.at, v: r.net })) }), { ko: '🔗 비트코인 따라잡기', now }) ? 'live' : 'shadow'; // 🧮 v228.92 심판 보류 → 그림자
}

// ── 저장
export function blLoad() {
  let g; try { g = S.load(BL.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = {};
  return { stats: g.stats && typeof g.stats === 'object' ? g.stats : {}, rows: Array.isArray(g.rows) ? g.rows : [], ...(fin(+g.off) ? { off: +g.off } : {}), ...(fin(+g.ra) ? { ra: +g.ra } : {}), ...(fin(+g.said) ? { said: +g.said } : {}) };
}
export function blSave(g) {
  try { if (g.rows.length > BL.keep) g.rows.splice(0, g.rows.length - BL.keep); S.save(BL.key, g); } catch { /* 기록만 */ }
  return g;
}
// 📋 한 줄 셈 (폰으로 보내는 꼴 · 숫자·글자만)
export function blSum(cfg = {}, g = blLoad(), trades = [], now = Date.now()) {
  const pf = blProof(g.rows), day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), live = blLive(trades);
  return { st: blStage(cfg, g, now), n: pf.n, ev: pf.ev, mean: pf.mean, t: pf.t, why: pf.why, coins: Object.keys(g.stats || {}).length, today: g.rows.filter(r => day(r.at) === day(now)).length,
    wait: g.rows.filter(r => r.net == null && !r.x).length, live: live.length, k: live.length < BL.halfN ? BL.half : 1, ...(+g.off > now ? { off: +g.off } : {}) };
}
export const blIn = x => (x && typeof x === 'object' && fin(+x.n) ? { st: ['off', 'shadow', 'rest', 'live'].includes(x.st) ? x.st : 'shadow', n: Math.max(0, Math.round(+x.n)), ev: Math.max(0, Math.round(+x.ev || 0)), mean: fin(+x.mean) && x.mean !== null ? +x.mean : null, t: fin(+x.t) ? +x.t : 0, why: String(x.why || '').slice(0, 60), coins: Math.max(0, Math.round(+x.coins || 0)), today: Math.max(0, Math.round(+x.today || 0)), wait: Math.max(0, Math.round(+x.wait || 0)), live: Math.max(0, Math.round(+x.live || 0)), k: +x.k === 1 ? 1 : BL.half, ...(fin(+x.off) && x.off ? { off: +x.off } : {}) } : null);
export function blLine(x) {
  const v = blIn(x); if (!v) return '';
  if (v.st === 'off') return '🔗 비트코인 따라잡기: 꺼짐';
  const sg = n => (n > 0 ? '+' : '') + n;
  const head = v.st === 'live' ? `실전 ×${v.k} (실전 ${v.live}번)` : v.st === 'rest' ? `3일 그림자 (실전 최근 합 < 0 · ${new Date(v.off + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')}까지)` : `그림자 ${Math.min(v.n, BL.proofN)}/${BL.proofN}`;
  return `🔗 비트코인 따라잡기 (BTC 1분 +${BL.r1}% · 3분 +${BL.r3}% → 늦게 따라오는 코인): ${head}${v.n ? ` · 평균 ${sg(v.mean)}% · t ${v.t} (${v.ev}묶음)` : ''} · 배운 코인 ${v.coins} · 오늘 신호 ${v.today} · 채점 대기 ${v.wait}${v.st === 'shadow' ? ` · 실전 조건: 30줄↑ 평균 > 0 · t > 2 (${v.why})` : ''}`;
}
export function blHtml(x, esc = s => String(s)) { try { const t = blLine(x); return t ? `<p class="note">${esc(t)}</p>` : ''; } catch { return ''; } }

// ── 엔진 고리 (main.js · 틱 뒤에 기다리지 않고) · 어떤 오류도 매매로 안 던짐
export function blInstall(eng, o = {}) {
  if (!eng || eng.__blOn || typeof eng.tick !== 'function') return false;
  eng.__blOn = true;
  const t0 = eng.tick, on = o.on || (() => true);
  eng.tick = async function (...a) {
    try { return await t0.apply(this, a); } finally { try { if (on() && !this.roOn) blTick(this).catch(() => {}); } catch { /* 기록만 */ } }
  };
  return true;
}
export async function blTick(eng, now = Date.now()) {
  if (eng.__blBusy || blMode(eng.cfg) === 'off' || !eng.api?.candles) return null;
  eng.__blBusy = true;
  try { return await blRun(eng, now); } finally { eng.__blBusy = false; }
}
export async function blRun(eng, now = Date.now()) {
  const g = (eng.__blG ||= blLoad()); let ch = false;
  const name = m => eng.names?.[m] || String(m).slice(4);
  // ② 신호 (요청 0)
  const mv = blBtcMove(eng.polls, now);
  if (mv?.hit && now - (eng.__blEv || 0) >= BL.coolMs) {
    eng.__blEv = now;
    const held = new Set((eng.st?.positions || []).map(p => p.market));
    const pk = blPick(g.stats, mv, m => held.has(m));
    if (pk.length) {
      const stage = blStage(eng.cfg, g, now);
      for (const x of pk) { const pl = blPlan(x.atr1); g.rows.push({ at: now, ev: now, m: x.m, px: x.px, btc: x.btc, w: x.w, beta: x.beta, corr: x.corr, exp: x.exp, alt: x.alt, ...pl, net: null }); }
      ch = true;
      eng.log?.(`🔗 BTC ${pk[0].w}분 +${pk[0].btc}% → 늦게 따라오는 코인 ${pk.map(x => `${name(x.m)}(기대 +${x.exp}% · 지금 ${x.alt}%)`).join(', ')} ${stage === 'live' ? '실전 확인' : '샀다면 기록 (그림자)'}`);
      if (stage === 'live') { const r = g.rows.at(-pk.length); try { const out = await blBuy(eng, r, blSizeK(J.trades()), now); if (out?.pos) r.live = 1; } catch { /* 그림자는 남음 */ } }
    }
  }
  // ① 배우기 (2분마다)
  if (now - (eng.__blUpd || 0) >= BL.updMs) {
    eng.__blUpd = now;
    try { ch = (await blLearnStep(eng, g, now)) || ch; } catch { /* 다음에 */ }
  }
  // ③ 채점 (65분 지난 것 3줄)
  for (const r of blDue(g.rows, now)) {
    let v = null;
    try { v = blGrade(barsMs(await eng.api.candles(r.m, 1, 200, kstTo(Math.min(now, r.at + 130 * 60e3)))), r); } catch { v = null; }
    if (v == null) blMiss(r, now); else r.net = v;
    ch = true;
  }
  // ⑤ 되돌리기
  try { const rv = blRevert(g, J.trades(), now); if (rv) { g.off = rv.off; g.ra = rv.ra; ch = true; eng.ui?.say?.('GUARD', `🔗 비트코인 따라잡기 실전 최근 ${rv.n}번 손익 합 ${rv.sum}% 라 3일 동안 그림자만 합니다 (기록은 계속).`); } } catch { /* 다음에 */ }
  const pf = blProof(g.rows);
  if (pf.ok && !g.said && blMode(eng.cfg) === 'auto') { g.said = now; ch = true; eng.ui?.say?.('SIM', `🔗 비트코인 따라잡기 그림자 ${pf.why} → 증명돼서 이제 작게(×${BL.half}) 실전으로 삽니다 (최근 합이 나빠지면 3일 그림자).`); }
  if (ch) blSave(g);
  return pf;
}
// 배우기 한 걸음: BTC 최신 · 코인 2개 최신 · 거꾸로 2걸음
async function blLearnStep(eng, g, now) {
  const api = eng.api;
  if (!eng.__blBtc || now - eng.__blBtc.at > 110e3) eng.__blBtc = { at: now, bars: barsMs(await api.candles('KRW-BTC', 1, 200)) };
  const btc = eng.__blBtc.bars;
  const list = [...new Set((eng.st?.watch?.coins || []).map(c => c.m).concat((eng.st?.positions || []).map(p => p.market)))].filter(m => m && m !== 'KRW-BTC' && !isStable(m));
  for (const m of list) if (!g.stats[m] && Object.keys(g.stats).length < BL.maxCoins) g.stats[m] = { at: 0 };
  const fwd = Object.keys(g.stats).sort((a, b) => (g.stats[a].at || 0) - (g.stats[b].at || 0)).slice(0, BL.updN);
  for (const m of fwd) { try { g.stats[m] = { ...blLearn(g.stats[m], btc, barsMs(await api.candles(m, 1, 200))), at: now }; } catch { g.stats[m].at = now; } }
  const back = Object.keys(g.stats).filter(m => g.stats[m].lo > 0 && g.stats[m].lo > now - BL.backMs && !g.stats[m].bx).sort((a, b) => g.stats[b].lo - g.stats[a].lo).slice(0, BL.backN);
  for (const m of back) {
    try {
      const to = kstTo(g.stats[m].lo + 6 * 60e3), b0 = barsMs(await api.candles('KRW-BTC', 1, 200, to)), a0 = barsMs(await api.candles(m, 1, 200, to));
      const lo0 = g.stats[m].lo, s = blLearn(g.stats[m], b0, a0);
      if (!(s.lo < lo0)) s.bx = 1; // 더 못 채움 (새 코인 · 오래 거래 없음)
      g.stats[m] = { ...s, at: g.stats[m].at };
    } catch { /* 다음에 */ }
  }
  const keys = Object.keys(g.stats); if (keys.length > BL.maxCoins) for (const k of keys.sort((a, b) => g.stats[a].at - g.stats[b].at).slice(0, keys.length - BL.maxCoins)) delete g.stats[k];
  return true;
}
// 실전 (증명된 뒤): 📢📦 코드 매수 공통 길 · 첫 20번 ×0.5
export async function blBuy(eng, r, sizeK = BL.half, now = Date.now()) {
  if (!r || typeof eng.codeBuy !== 'function') return null;
  const nm = eng.names?.[r.m] || r.m.slice(4);
  if (!(eng.autoOn || eng.scalpAuto)) return null;
  if ((eng.st.day?.btcl || 0) >= BL.maxDay) { eng.log?.(`🔗 ${nm}: 비트코인 따라잡기 매수 안 함 (오늘 ${BL.maxDay}번 다 씀)`); return null; }
  const open = (typeof eng.openAll === 'function' ? eng.openAll() : eng.st.positions || []).filter(p => p.via === BL.via).length;
  if (open >= BL.maxOpen) return null;
  if (eng.api?.warnings) { const bad = await laneWarn(eng.api, r.m); if (bad) { eng.log?.(`🔗 ${nm}: 비트코인 따라잡기 매수 안 함 (🚫 ${bad})`); return null; } }
  const ob = await eng.api.orderbook([r.m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0], ask = +u?.ask_price, bid = +u?.bid_price;
  if (!(ask > 0)) return null;
  const maxMove = Math.max(0.05, r3(r.gap ?? (r.exp - r.alt)) / 2);
  if ((ask / r.px - 1) * 100 > maxMove) { eng.log?.(`🔗 ${nm}: 비트코인 따라잡기 매수 안 함 (그새 ${r3((ask / r.px - 1) * 100)}% 따라옴)`); return null; }
  let krw = 0; try { krw = Math.floor(sizePlan({ price: ask, plan: { stop_price: ask * (1 - r.stopPct / 100), target_price: ask * (1 + r.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: eng.cfg, equity: Math.min(eng.equity(), eng.cfg.capitalKRW * 2), cash: eng.equity(), guardMult: 1, scalp: true }).krw * sizeK); } catch { krw = 0; }
  const depth = depthOf(ob?.[0]); if (krw > 0 && !(depth >= 5 * krw)) { eng.log?.(`🔗 ${nm}: 비트코인 따라잡기 매수 안 함 (호가가 얇음)`); return null; }
  const sp = bid > 0 ? r3((ask - bid) / ((ask + bid) / 2) * 100) : null;
  const out = await eng.codeBuy({ m: r.m, name: nm, px: ask, last: ask, maxMove, depth: Math.round(depth), stopPct: r.stopPct, targetPct: r.targetPct, sizeK, via: BL.via, tag: '🔗', who: 'BLITZ', spread: sp, scalp: true,
    text: `🔗 비트코인 따라잡기: BTC ${r.w}분 +${r.btc}% · ${nm}은 보통 1~5분 늦게 따라오는데 아직 ${r.alt}% → 증명된 길이라 작게(×${sizeK}) 삽니다`,
    thesis: `🔗 BTC +${r.btc}% · 늦은 베타 ${r.beta} · 기대 +${r.exp}% · 지금 ${r.alt}%` }, now,
  () => { eng.st.day.btcl = (eng.st.day.btcl || 0) + 1; return () => { eng.st.day.btcl = Math.max(0, (eng.st.day.btcl || 0) - 1); }; });
  return out?.pos ? out : null;
}
let blC = null;
export function blSumC(eng, now = Date.now()) { // 서버 페이지 📋 · stSlice (30초 묶음)
  if (blC && now - blC.at < 30e3 && blC.mode === eng?.cfg?.btcLead) return blC.v;
  const v = blSum(eng?.cfg || {}, eng?.__blG || blLoad(), J.trades(), now);
  blC = { at: now, mode: eng?.cfg?.btcLead, v };
  return v;
}
