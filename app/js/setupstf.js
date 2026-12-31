// 📐 v203 1분봉·15분봉 차트 자리 (코드 · AI 0원 · 빗썸 공개 봉만 · 새 주소 없음)
//  같은 자리 17가지(setups.js)를 1분봉·15분봉에도 → 이름 뒤에 @1m · @15m (예: pb@15m)
//  성적: 15분봉 = 이미 받아 둔 1년 차트 성적(setupStats u15 · 📐 자리 1년 시험이 이미 셈 · 요청 0)
//        1분봉 = 30일 (따로 받음 'ptc1' · 회의 후보·보유·신규 상장 코인만 · 최대 12개 · 20초에 요청 1번)
//  같은 비용·기준선·줄여 보기·믿음 문턱(코인 5개·100번↑) · 손절·목표는 그 봉의 ATR 로 (기존 한도 0.5~1.2% 안)
//  믿을 만한 성적이 있는 자리만 씀 (성적 없는 1분·15분 자리는 후보를 안 채움) · 5분봉 자리보다 기대 수익이 높을 때만 바꿔 씀
//  🧨 5분봉이 진짜 하락이면 바꾸지 않음 (덜 사게만)
import { load, save } from './store.js';
import { openKV } from './idb.js';
import { ChartCache, planReq, skey } from './chartcache.js';
import { normCandles } from './ta.js';
import { SU, SU_KO, colsOf, prep, judgeAt, backtest, coinArr, allArr, shrink, statOf, partOf, suState, suLook, capOf, stopCapOf, penOf, stWin } from './setups.js'; // 🔧 v199 잰 감점 · 승률 줄여 보기
import { SCALP } from './sim.js';
import { rbBlocked } from './robust.js'; // 🧪 v207 운 거르기

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
export const TF = Object.freeze({ key: 'setupStatsTF', db: 'ptc1', days1: 30, maxCoins: 8, want1: 8, scan1: 6, scanWinSec: 60, tickSec: 20, everyH: 6, ver: 203, keepCoins: 30, gapMs: 300, min1N: 20 * 1440 * 0.7, edge: 0.05, lagK: 0.5, lagMin: 0.05, lookH: 6 });
// 🔧 v203 검사: 1분봉 성적은 코인마다 약 20일치(봉 2만↑)가 쌓여야 셈·씀 (몇 시간 치 성적 = 과적합) · 회의 길은 몇 분 늦게 사므로 1분봉 기대에서 ½ ATR 뺌
//  · 5분봉 자리보다 +0.05%↑ 높을 때만 바꿈 (셋 중 최대를 고르는 부풀림) · 1분봉도 미래 엿보기 검사 (걸리면 1분봉 성적 안 씀)
//  · 1분봉 저장 코인 12 → 8개 (폰 저장 한도)
export const tfId = (id, u) => `${id}@${u}m`;
export const tfBase = id => String(id ?? '').split('@')[0];
export const tfOf = id => { const m = /@(\d+)m$/.exec(String(id ?? '')); return m ? +m[1] : 5; };
export const tfOn = cfg => cfg?.tfSetups !== false;

// 1분봉 성적 (폰 저장 · 작음 · 다시 계산하면 됨)
export const tfState = () => { try { const s = load(TF.key, null); if (!(s && typeof s === 'object' && s.coins)) return { coins: {} }; const coins = {}; for (const [m, x] of Object.entries(s.coins)) if (x?.n1 >= TF.min1N) coins[m] = x; return { ...s, coins }; } catch { return { coins: {} }; } };
const tfStateRaw = () => { try { const s = load(TF.key, null); return s && typeof s === 'object' && s.coins ? s : { coins: {} }; } catch { return { coins: {} }; } };
// 이 코인 이 자리 성적 (us: ['u15'] = 15분봉 1년 · ['u1'] = 1분봉 30일) · setups.evStat 과 같은 식
export function evStatU(st, m, id, us) {
  const ca = coinArr(st, m, id, us), ga = allArr(st, id, us, m), cb = coinArr(st, m, '_b', us), gb = allArr(st, '_b', us, m);
  const raw = shrink(ca[0], ca[2], ga[0], ga[2]), base = shrink(cb[0], cb[2], gb[0], gb[2]);
  const mm = r3(raw > base ? raw - Math.max(0, base - SU.baseFree) / 2 : Math.min(raw, raw - base));
  const trusted = !st?.leak && ga.coins + (ca[0] ? 1 : 0) >= SU.minCoins && ga[0] + ca[0] >= SU.minAll && !(mm > 0 && rbBlocked(`su:${id}@${String(us?.[0] || 'u5').slice(1)}m`)); // 🧪 v207
  return { coin: statOf(ca), all: statOf(ga), raw: r3(raw), base: r3(base), m: mm, trusted, coinOk: trusted && ca[0] >= SU.minN };
}

// 지금 자리 (u 분봉) · 믿을 만한 성적이 있는 자리만 · 돌려줌: liveSetup 과 같은 모양 (id = pb@15m) | null
export function liveSetupTF(bars, u, { at = Date.now(), rt = SU.rt0, st = null, st5 = null, market = '', cap = SU.maxLoss, buyCap = cap } = {}) {
  const S = colsOf(bars, u, at); if (S.n < SU.warm + 5) return null;
  const I = prep(S), i = S.n - 1, us = [`u${u}`];
  const c0 = fin(cap) && cap > 0 ? cap : SU.maxLoss, j = judgeAt(S, I, i, rt, null, { cap: c0, buyCap: fin(buyCap) && buyCap > 0 ? buyCap : c0 });
  if (j.rd) return null; // 🧨 진짜 하락 → 자리 없음
  // 🔧 v199 같은 식: 기대 = 줄인 평균 − 이 자리 감점(5분봉 시험에서 잰 값 · 반등형은 하락 역행 감점 없음) − 비용 차이 (세기는 순서만)
  const pst = st5 || st;
  const rtB = fin(st?.coins?.[market]?.rt) ? st.coins[market].rt : SU.rt0, extra = Math.max(0, (fin(rt) ? rt : SU.rt0) - rtB);
  const hits = j.hits.map(x => { const e = evStatU(st, market, x.id, us), pe = penOf(pst, x.id, j.antiAll || j.anti); return e.trusted ? { ...x, pen: pe, ev: r3(e.m - pe - extra), trusted: true, coinOk: e.coinOk, st: stWin(e) } : null; }).filter(Boolean);
  const best = hits.sort((a, b) => b.ev - a.ev || b.strength - a.strength)[0];
  if (!best) return null;
  const pen = best.pen;
  const px = S.c[i], stopLo = r2(Math.max(SCALP.stopMin, 0.5 * (j.atrPct || 0), SU.rtK * (fin(rt) ? rt : SU.rt0)));
  const id = tfId(best.id, u);
  return { at, id, ko: SU_KO[id] || best.ko, tf: u, base: best.id, strength: best.strength, ev: best.ev, trusted: true, stopPct: best.stopPct, targetPct: best.targetPct, stopPx: best.stopUse ?? best.stop, stopRaw: best.rawPct, ...(best.stopSrc ? { stopSrc: best.stopSrc } : {}), stopLo,
    ...(fin(best.targetPct) ? { targetPx: px * (1 + best.targetPct / 100) } : {}), rr: best.rr, why: `${u}분봉 · ${best.why}`, st: best.st, ...(extra > 0.005 ? { extra: r3(extra) } : {}),
    part: partOf(best, pen), pen, anti: j.anti.map(a => ({ id: a.id, ko: a.ko, why: a.why })), hits: hits.map(x => ({ id: tfId(x.id, u), s: x.strength, ev: x.ev })), candle: j.candle?.ko || null, price: px, atrPct: j.atrPct };
}

// 셋 중 고르기: 5분봉 자리(su5) · 15분봉 · 1분봉 → 기대 수익이 가장 높은 것 (5분봉 자리보다 확실히 높을 때만 바꿈 · 🧨 5분봉 진짜 하락이면 그대로)
export function tfBest(su5, alts = []) {
  if (su5?.rd) return su5;
  const e5 = su5?.id != null && fin(su5.ev) ? su5.ev + TF.edge : -Infinity;
  const xs = alts.filter(x => x?.id && fin(x.ev) && x.ev > e5 + 1e-9).sort((a, b) => b.ev - a.ev);
  if (!xs.length) return su5;
  const b = xs[0];
  return { ...b, ...(su5?.id ? { alt5: { id: su5.id, ev: su5.ev } } : {}), ...(su5?.far ? { far: su5.far } : {}) };
}

// ── 1분봉 받을 코인 (엔진이 정함: 보유 · 회의 후보 · 신규 상장) · 스캔 1분에 최대 6번만 1분봉을 받음 ──
let want1 = new Set(), bud = { at: 0, n: 0 };
export const setTf1Want = ms => { want1 = new Set((ms || []).filter(Boolean)); };
export const tf1Want = () => [...want1];
export function tf1Take(m, hot = false, now = Date.now()) {
  if (!want1.has(m) && !hot) return false;
  if (now - bud.at > TF.scanWinSec * 1e3) bud = { at: now, n: 0 };
  if (bud.n >= TF.scan1) return false;
  bud.n++; return true;
}
export const _tfReset = () => { want1 = new Set(); bud = { at: 0, n: 0 }; };

// 회의 길(스캔 → AI 회의 몇 분)로 사는 1분봉 자리: 늦게 사는 값 만큼 기대를 깎음 (½ × 1분 ATR · 최소 0.05%)
export function lag1(su) {
  if (!su?.id || !fin(su.ev)) return su;
  const lag = r3(Math.max(TF.lagMin, TF.lagK * (fin(su.atrPct) ? su.atrPct : 0)));
  return { ...su, ev: r3(su.ev - lag), lag };
}
// 스캔(market.js)에서: 5분봉 자리 → 15분봉(이미 받은 봉 · 요청 0) · 1분봉(받을 코인만 · 1번) 자리와 비교
export async function tfPick(su5, { api = null, market, c15 = null, rt, cap, buyCap, st5 = null, hot = false, now = Date.now() } = {}) {
  const alts = [];
  try { if (c15?.length) alts.push(liveSetupTF(c15, 15, { at: now, rt, st: st5 || suState(), market, cap, buyCap })); } catch { /* 15분봉 자리 없음 */ }
  if (api && tf1Take(market, hot, now)) {
    try { const b1 = normCandles(await api.candles(market, 1, 200)); alts.push(lag1(liveSetupTF(b1, 1, { at: now, rt, st: tfState(), st5: st5 || suState(), market, cap, buyCap }))); } catch { /* 1분봉 못 받음 */ }
  }
  return tfBest(su5, alts);
}

// ── 1분봉 30일 차트 (따로 'ptc1' · 1분봉만) ────────────────────────────────
export class TfCache extends ChartCache {
  constructor(o = {}) { super({ open: () => openKV(globalThis.indexedDB, TF.db), ...o }); }
  pick(want, now) {
    const list = [];
    for (const m of want) { const f = this.fails.get(skey(m, 1)); if (f && f.until > now) continue; const p = planReq(this.meta(m, 1), 1, now, TF.days1); if (p) list.push({ m, u: 1, days: TF.days1, p }); }
    const rank = x => (x.p.kind === 'top' || x.p.kind === 'hole' ? 0 : 1);
    return list.sort((a, b) => rank(a) - rank(b))[0] || null;
  }
  // 12개 넘으면 원하는 코인이 아닌 것부터 (오래 안 쓴 순) 지움
  async trim(want, now = Date.now(), max = TF.maxCoins) {
    if (!(await this.init())) return [];
    const ws = new Set(want);
    for (const x of Object.values(this.idx)) if (ws.has(x.m)) x.at = now;
    const coins = [...new Set(Object.values(this.idx).map(x => x.m))].map(m => ({ m, at: Math.max(...Object.values(this.idx).filter(x => x.m === m).map(x => x.at || 0)) })).sort((a, b) => a.at - b.at);
    const gone = coins.slice(0, Math.max(0, coins.length - max)).filter(c => !ws.has(c.m)).map(c => c.m);
    if (!gone.length) return [];
    const del = [], nidx = { ...this.idx };
    for (const [k, x] of Object.entries(this.idx)) if (gone.includes(x.m)) { for (const c of x.ch || []) del.push(`${x.m}|${x.u}|${c}`); delete nidx[k]; }
    await this.kv.putMany({ idx: nidx }, del);
    this.idx = nidx;
    return gone;
  }
}

// 성적 다시 셀 코인 하나 (6시간 · 봉 30%↑ 늘어남 · 예전 버전)
export function tfDue(cc, st, now = Date.now()) {
  const xs = Object.values(cc?.idx || {}).filter(x => x?.u === 1 && x.n >= TF.min1N);
  const due = x => { const r = st.coins[x.m]; return !r || (r.v || 0) < TF.ver || now - (r.at || 0) >= TF.everyH * 3600e3 || x.n > (r.n1 || 0) * SU.grow + 200; };
  return xs.filter(due).sort((a, b) => (st.coins[a.m]?.at || 0) - (st.coins[b.m]?.at || 0))[0]?.m || null;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  // 20초마다 (기다리지 않음): 1분봉 받을 코인 정함 → 1번 받기 → 1분에 한 코인 1분봉 30일 성적
  async tfTick(now = Date.now()) {
    if (this.tfBusy || !tfOn(this.cfg) || this.cfg.style !== 'scalp' || this.cfg.chartScalp === 'off' || this.cfg.yearTest === false || now - (this.tfAt || 0) < TF.tickSec * 1e3) return null;
    if (globalThis.navigator?.onLine === false) return null;
    this.tfBusy = true; this.tfAt = now;
    try {
      const want = [...new Set([...(this.st.positions || []).map(p => p.market), ...(this.yrPicks || []).map(p => p.market), ...(this.lstWatch?.() || [])])].filter(m => m && m !== 'KRW-BTC').slice(0, TF.want1);
      setTf1Want(want);
      if (!want.length) return null;
      const cc = (this.tfCache ||= new TfCache());
      if (!(await cc.init())) return null;
      if (now - (this.tfTrimAt || 0) > 3600e3) { this.tfTrimAt = now; await cc.trim(want, now).catch(() => {}); }
      if (now >= cc.pauseUntil) {
        try { await cc.step(this.api, want, now); cc.errs = 0; }
        catch (e) { cc.errs++; cc.err = String(e?.message || e).slice(0, 80); cc.pauseUntil = now + Math.min(600e3, 60e3 * 2 ** (cc.errs - 1)); }
      }
      if (this.busy || now - (this.tfBtAt || 0) < 60e3) return null;
      const st = tfStateRaw(), m = tfDue(cc, st, now); if (!m) return null;
      this.tfBtAt = now;
      const S = await cc.load(m, 1, now, false).catch(() => null); if (!S?.n) return null;
      const t0 = Date.now(), pause = async () => { await new Promise(r => setTimeout(r, 0)); while (this.busy && Date.now() - t0 < SU.busyMaxMin * 60e3) await new Promise(r => setTimeout(r, 2000)); };
      const rt = (this.cfg.feePct + this.cfg.slippagePct) * 2;
      const cap = stopCapOf(this.cfg), buyCap = capOf(this.cfg, false); // 📐 1년 시험과 같은 한도 (손절은 고정 · 🌵 완화 없음)
      const beR = (() => { try { return this.suBeR?.() ?? 1; } catch { return 1; } })();
      const rb = { b: {}, nb: null, span: TF.days1 * 1440 }; // 🧪 v207 시간 칸
      const u1 = await backtest({ ...S, u: 1 }, rt, { pause, cap, buyCap, cc: this.cfg.fakeDropStop !== 'off', pats: false, beR, rb });
      let look = null; if (now - (tfStateRaw().lookAt || 0) >= TF.lookH * 3600e3 && S.n > SU.warm + 50) { await pause(); const idx = Array.from({ length: 8 }, () => SU.warm + Math.floor(Math.random() * (S.n - SU.warm))); look = suLook({ ...S, u: 1 }, idx, rt); } // 🔭 1분봉 미래 엿보기 검사
      const st2 = tfStateRaw(); st2.coins[m] = { at: now, v: TF.ver, rt: r3(rt), n1: S.n, u1, r1: { b: rb.b } };
      if (look) { st2.lookAt = now; if (!look.ok) { st2.leak = { at: now, m, bad: look.bad.slice(0, 4) }; this.log?.(`🔭 📐 1분봉 자리 미래 엿보기 검사에 걸림 (${m}) → 1분봉 성적을 안 써요.`); } else if (st2.leak) delete st2.leak; }
      const ks = Object.keys(st2.coins).sort((a, b) => (st2.coins[b].at || 0) - (st2.coins[a].at || 0));
      for (const k of ks.slice(TF.keepCoins)) delete st2.coins[k];
      st2.at = now; save(TF.key, st2);
      return m;
    } catch { return null; } finally { this.tfBusy = false; }
  },
};
