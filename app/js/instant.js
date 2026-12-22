// 🎯 v198 즉시 회의: 좋은 신호가 보이면 정기 회의 간격을 기다리지 않고 그 코인부터 바로 회의 (신호 찾기는 모두 코드 · AI 0원)
//  신호 4가지
//   ① 📐 시완 가벼운 훑기 (회의 사이 1분 반마다): 지난 스캔 코인 6개씩 돌아가며 5분봉 1번씩 → 📐 자리 기대 ≥ 💪 매수 강도 기대 문턱 · 또는 🔎 비슷한 장면 기대 ≥ 문턱
//   ② 📈 업비트 선행: 업비트 1분 +0.8%↑ · 거래대금 평소의 3배↑ · 빗썸은 아직 덜 따라옴 (예전 업비트 선행 감시 자료 · 10초마다로 당김 · 전달 서버 /upbit/* 그대로)
//   ③ 🌏 바이낸스 선행: 바이낸스(달러) 1분 +0.8%↑ 인데 빗썸은 아직 · BTC·ETH 가 바이낸스에서 1분 +0.5%↑ 먼저 (예전 바이낸스 시세 그대로 · 10초마다)
//   ④ ⚡ 실시간 급변: v197 웹소켓 체결로 보유·후보 코인이 1분 안 저점 대비 +1%↑
//  지킴 (돈·AI 비용)
//   · 같은 코인은 20분 안 다시 안 엶 (그 뒤 가격이 1% 넘게 움직였으면 엶) · 즉시 회의끼리 3분 간격 · 1시간 8번까지
//   · 회의 중·결재 대기·매수 중이면 하나만 줄 세워 끝나면 바로 (5분 지나면 버림)
//   · 새 매수 멈춤 · 서킷 브레이커 · 쉬는 시간(🕒·📅) · 장 마감 · AI 예산 다 씀 · 즉시 회의 매수 유형이 성적 나빠 쉼 → 절대 안 엶
//  회의: 예전 '앞당긴 회의' 길(earlyMeet) 그대로 · 매수 유형 'instant' (🧭 성적 나쁘면 자동으로 쉼) · 신호 코인을 후보 맨 앞 (AI 직원이 보는 앞 5개 안)
import { isScalp, simScalpRef } from './sim.js';
import { normCandles } from './ta.js';
import { roundTripPct } from './risk.js';
import { liveSetup, suOn, suState, suReady, suWorth, SU, SU_KO, capOf, stopCapOf } from './setups.js';
import { bsKnobs } from './buystr.js';
import { buildScenes, analogOf } from './analog.js';
import * as J from './journal.js';
import * as S from './store.js';

export const IM = Object.freeze({
  coinMin: 20, movePct: 1, gapMin: 3, perHour: 8, qMs: 5 * 60e3, // 지킴
  scanMs: 90e3, scanN: 6, scanAfterMs: 60e3, candMs: 120e3,       // ① 시완 가벼운 훑기
  leadMs: 10e3,                                                    // ②③ 업비트·바이낸스 받는 간격 (예전 15초)
  upPct: 0.8, volX: 3, followK: 0.5,                               // ② 업비트
  bnPct: 0.8, majorPct: 0.5,                                       // ③ 바이낸스 (BTC·ETH 는 0.5%)
  rtPct: 1, rtWinMs: 60e3, rtSpanMs: 20e3, rtKeepMs: 90e3, rtMaxN: 400, // ④ 실시간
  key: 'imStats',
});
export const IM_SRC = Object.freeze({ setup: '📐 시완', upbit: '📈 업비트', binance: '🌏 바이낸스', rt: '⚡ 실시간' });
export const IM_WHO = Object.freeze({ setup: 'SIM', upbit: 'DIANA', binance: 'DIANA', rt: 'WATCH' });
export const IM_MODES = ['on', 'off'];
export const imOn = cfg => !!cfg && cfg.instantMeet !== 'off';
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const pc = x => `${x > 0 ? '+' : ''}${x}%`;
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 1분 흐름 (업비트·바이낸스): 가격 + 누적 거래대금 기록 → 1분 등락 % · 거래대금 몇 배 ───────────
export class ImFlow {
  constructor(keepMs = 6 * 60e3) { this.h = []; this.keepMs = keepMs; }
  push(at, px, acc = null) { this.h.push({ at, px: px || {}, acc: acc || null }); while (this.h.length && at - this.h[0].at > this.keepMs) this.h.shift(); }
  info(m, now = Date.now()) {
    const last = this.h.at(-1);
    if (!last || !(last.px[m] > 0)) return null;
    const prev = this.h.find(x => now - x.at <= 90e3 && now - x.at >= 45e3 && x.px[m] > 0);
    const p1 = prev ? r2((last.px[m] / prev.px[m] - 1) * 100) : null;
    let vx = null;
    if (prev && fin(last.acc?.[m]) && fin(prev.acc?.[m])) {
      const first = this.h.find(x => fin(x.acc?.[m]));
      const dt1 = (last.at - prev.at) / 60e3, d1 = last.acc[m] - prev.acc[m], span = (prev.at - first.at) / 60e3, d0 = prev.acc[m] - first.acc[m];
      if (dt1 > 0 && d1 >= 0 && span >= 3 && d0 > 0) vx = Math.round(d1 / dt1 / (d0 / span) * 10) / 10; // 하루 기준 시각에 0으로 돌아가면(줄어듦) 모름
    }
    return { p1, vx, n: this.h.filter(x => x.px[m] > 0).length };
  }
}
// 업비트 시세 줄 → { px, acc }
export function upRows(j) {
  const px = {}, acc = {};
  for (const t of Array.isArray(j) ? j : []) { const m = t?.market; if (typeof m !== 'string' || !(+t.trade_price > 0)) continue; px[m] = +t.trade_price; const a = +(t.acc_trade_price ?? NaN); if (fin(a)) acc[m] = a; }
  return { px, acc };
}

// ── 실시간 체결 고리 (코인마다 최근 90초) ──────────────────────────────
export function rtPush(ring, px, at, P = IM) { ring.push([at, px]); while (ring.length && (at - ring[0][0] > P.rtKeepMs || ring.length > P.rtMaxN)) ring.shift(); return ring; }
// 최근 1분 저점 대비 지금 몇 % (저점이 지금보다 앞 · 20초 넘게 · 3번 이상 받았을 때만) | null
export function rtMove(ring, now = Date.now(), P = IM) {
  const xs = (ring || []).filter(([t]) => now - t <= P.rtWinMs && t <= now);
  if (xs.length < 3 || xs.at(-1)[0] - xs[0][0] < P.rtSpanMs) return null;
  let lo = Infinity, loI = -1; xs.forEach(([, p], i) => { if (p < lo) { lo = p; loI = i; } });
  if (!(lo > 0) || loI >= xs.length - 1) return null;
  return r2((xs.at(-1)[1] / lo - 1) * 100);
}

// ── 지킴 ─────────────────────────────────────────────────────────────
export const imBlank = (now = Date.now()) => ({ day: kstDay(now), meet: {}, buy: {}, log: [], q: null, tot: { meet: 0, buy: 0 } });
export function imLoad(now = Date.now()) {
  let g; try { g = S.load(IM.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = imBlank(now);
  g.meet ||= {}; g.buy ||= {}; g.log = Array.isArray(g.log) ? g.log : []; g.tot ||= { meet: 0, buy: 0 }; g.q ??= null;
  if (g.day !== kstDay(now)) { g.day = kstDay(now); g.meet = {}; g.buy = {}; }
  g.log = g.log.filter(x => x && now - x.at < 3600e3 * 2);
  return g;
}
// 이 신호로 지금 열어도 되나 → { ok, why }
export function imGuard(g, sig, now = Date.now(), P = IM) {
  const log = (g?.log || []).filter(x => now - x.at < 3600e3);
  const last = log.at(-1);
  if (last && now - last.at < P.gapMin * 60e3) return { ok: false, why: `즉시 회의끼리 ${P.gapMin}분 간격` };
  if (log.length >= P.perHour) return { ok: false, why: `1시간 ${P.perHour}번 다 씀` };
  const same = (g?.log || []).filter(x => x.m === sig.m).at(-1);
  if (same && now - same.at < P.coinMin * 60e3) {
    const mv = fin(sig.px) && same.px > 0 ? Math.abs(sig.px / same.px - 1) * 100 : 0;
    if (!(mv > P.movePct)) return { ok: false, why: `같은 코인 ${P.coinMin}분 안 (가격 ${r2(mv)}% 움직임)` };
  }
  return { ok: true, why: '' };
}
export function imRecord(g, sig, now = Date.now()) {
  g.log.push({ at: now, src: sig.src, m: sig.m, ...(fin(sig.px) ? { px: sig.px } : {}) });
  g.meet[sig.src] = (g.meet[sig.src] || 0) + 1; g.tot.meet = (g.tot.meet || 0) + 1;
  return g;
}
// 회의 중이면 하나만 줄 세움 (이미 있으면 그대로 · 5분 지난 것은 새 것으로)
export function imQueue(g, sig, now = Date.now(), P = IM) {
  if (g.q && now - g.q.at <= P.qMs) return false;
  g.q = { at: now, sig }; return true;
}
// 신호 코인을 후보 맨 앞으로 (나머지 순서 그대로)
export function imFront(picks, focus) {
  const fm = (focus || []).map(f => f?.market).filter(Boolean);
  if (!fm.length || !Array.isArray(picks)) return picks;
  const head = fm.map(m => picks.find(p => p.market === m)).filter(Boolean);
  return [...head, ...picks.filter(p => !head.includes(p))];
}

// ── 신호 찾기 (순수) ─────────────────────────────────────────────────
//  ② 업비트: up = ImFlow · lead(m) = 예전 UpbitLead.info (빗썸 1분)
export function upSigs(flow, lead, ms, now = Date.now(), P = IM) {
  const out = [];
  for (const m of ms) {
    if (m === 'KRW-BTC') continue;
    const x = flow?.info(m, now); if (!x || !fin(x.p1) || x.p1 < P.upPct || !fin(x.vx) || x.vx < P.volX) continue;
    const bt = lead?.(m)?.bt1m;
    if (fin(bt) && bt > x.p1 * P.followK) continue; // 빗썸이 이미 따라옴
    out.push({ src: 'upbit', m, p1: x.p1, vx: x.vx, bt: fin(bt) ? bt : null, score: x.p1 * Math.min(x.vx, 10) });
  }
  return out.sort((a, b) => b.score - a.score);
}
//  ③ 바이낸스: flow = 달러 가격 ImFlow · lead(m) = 예전 BinanceLead.info (빗썸 1분 · 빗썸을 모르면 안 씀)
export function bnSigs(flow, lead, ms, now = Date.now(), P = IM) {
  const out = [];
  for (const m of ms) {
    const major = m === 'KRW-BTC' || m === 'KRW-ETH', need = major ? P.majorPct : P.bnPct;
    const x = flow?.info(m, now); if (!x || !fin(x.p1) || x.p1 < need) continue;
    const bt = lead?.(m)?.bt1m;
    if (!fin(bt) || bt > x.p1 * P.followK) continue;
    out.push({ src: 'binance', m, p1: x.p1, bt, major, score: x.p1 / need });
  }
  return out.sort((a, b) => b.score - a.score);
}
//  ④ 실시간: rings = { m: [[at, px]] } · ms = 보유·후보
export function rtSigs(rings, ms, held = new Set(), now = Date.now(), P = IM) {
  const out = [];
  for (const m of ms) { const p = rtMove(rings?.[m], now, P); if (fin(p) && p >= P.rtPct) out.push({ src: 'rt', m, p1: p, held: held.has(m), px: rings[m].at(-1)[1], score: p }); }
  return out.sort((a, b) => b.score - a.score);
}
//  ① 시완 가벼운 훑기: series = [{ market, bars }] (5분봉) → 자리 기대 · 장면 기대가 문턱(floor) 넘는 코인
export function scanRows(series, { rt = 0.18, floor = SU.margin, su = false, st = null, cap = SU.maxLoss, buyCap = cap, analog = true, btc = null, noise = 1, cal = k => k, setupOf = liveSetup, sceneOf = (sc, m, bars, px) => analogOf(sc, m, simScalpRef(bars, rt, px, noise)), scenesOf = buildScenes } = {}) {
  const out = [];
  let scenes = null;
  if (analog) { try { scenes = scenesOf(series, btc); } catch { scenes = null; } }
  for (const { market: m, bars } of series || []) {
    try {
      const px = bars?.at(-1)?.close;
      if (!(px > 0)) continue;
      if (su) {
        const s = setupOf(bars, { rt, st, market: m, cap, buyCap });
        if (suWorth(s, floor)) { out.push({ src: 'setup', kind: 'su', m, px, ev: s.ev, id: s.id, score: s.ev }); continue; }
      }
      if (scenes) {
        const k = cal(sceneOf(scenes, m, bars, px));
        const ev = k?.n ? (k.calN ? k.evCal : k.ev) : null;
        if (fin(ev) && ev >= floor - 1e-9 && ev - k.baseEv > 0) out.push({ src: 'setup', kind: 'scene', m, px, ev: r2(ev), n: k.n, pWin: k.pWin, score: ev });
      }
    } catch { /* 그 코인만 건너뜀 */ }
  }
  return out.sort((a, b) => b.score - a.score);
}
// 콘솔 한 줄: "🎯 업비트 선행: 리플 1분 +1.2% · 거래량 4배 → 즉시 회의"
export function imText(sig, name, floor = null) {
  const nm = name || sig.m.slice(4);
  if (sig.src === 'upbit') return `🎯 업비트 선행: ${nm} 1분 ${pc(sig.p1)} · 거래량 ${sig.vx}배${fin(sig.bt) ? ` (빗썸 ${pc(sig.bt)})` : ''} → 즉시 회의`;
  if (sig.src === 'binance') return `🎯 바이낸스 선행: ${nm} 1분 ${pc(sig.p1)} (빗썸 ${pc(sig.bt)})${sig.major ? ' · 큰 코인이 먼저 움직임' : ''} → 즉시 회의`;
  if (sig.src === 'rt') return `🎯 실시간 급변: ${nm} 1분 저점 대비 ${pc(sig.p1)} (${sig.held ? '보유' : '후보'}) → 즉시 회의`;
  if (sig.kind === 'su') return `🎯 시완 자리: ${nm} 📐 ${SU_KO[sig.id] || sig.id} 기대 ${pc(sig.ev)}${fin(floor) ? ` (문턱 +${floor}%)` : ''} → 즉시 회의`;
  return `🎯 시완 장면: ${nm} 비슷한 장면 ${sig.n}번 기대 ${pc(sig.ev)}${fin(floor) ? ` (문턱 +${floor}%)` : ''} → 즉시 회의`;
}
// 📋 현황판 한 줄
export function imBoardText(g, cfg = {}, info = {}) {
  if (!imOn(cfg)) return '🎯 즉시 회의: 꺼짐 (설정)';
  const src = k => `${IM_SRC[k]} ${g?.meet?.[k] || 0}`;
  const n = Object.values(g?.meet || {}).reduce((s, x) => s + x, 0), b = Object.values(g?.buy || {}).reduce((s, x) => s + x, 0);
  const bs = Object.entries(g?.buy || {}).filter(([, x]) => x > 0).map(([k, x]) => `${IM_SRC[k] || k} ${x}`).join(' · ');
  return `🎯 즉시 회의 (오늘): ${n}번 (${Object.keys(IM_SRC).map(src).join(' · ')}) → 그 뒤 매수 ${b}번${bs ? ` (${bs})` : ''} · 누적 ${g?.tot?.meet || 0}번 → 매수 ${g?.tot?.buy || 0}번${g?.q ? ' · 1개 줄 섬' : ''}${info.why ? ` · 지금 안 엶: ${info.why}` : ''}`;
}

// ── 엔진 메서드 ───────────────────────────────────────────────────────
export const methods = {
  imG(now = Date.now()) { if (!this.imState || this.imState.day !== kstDay(now)) this.imState = imLoad(now); return this.imState; },
  imSave() { try { S.save(IM.key, this.imState); } catch { /* 기록만 */ } },
  // ②③ 받는 간격: 켰으면 10초 (예전 15초)
  imLeadMs(base) { return imOn(this.cfg) && isScalp(this.cfg) ? Math.min(base, IM.leadMs) : base; },
  // 회의 중·결재 대기·매수 중에도 업비트·바이낸스를 받음 (신호를 줄 세우려고 · 켰을 때만)
  imBusyPoll(ph = this.ph()) { return imOn(this.cfg) && isScalp(this.cfg) && ph?.phase === 'trade' && !this.st.kill && !!(this.busy || this.st.pending || this.buyN > 0); },
  imUpPush(now, j) { try { if (!imOn(this.cfg)) return; const r = upRows(j); (this.imUp ||= new ImFlow()).push(now, r.px, r.acc); } catch { /* 기록만 */ } },
  imBnPush(now, usd) { try { if (!imOn(this.cfg)) return; (this.imBn ||= new ImFlow()).push(now, { ...(usd || {}) }); } catch { /* 기록만 */ } },
  imRtPush(m, px, at = Date.now()) { try { if (!imOn(this.cfg) || !(px > 0)) return; rtPush(((this.imRt ||= {})[m] ||= []), px, at); } catch { /* 기록만 */ } },
  // 절대 안 여는 때 (이유 글 · 없으면 '')
  imBlockWhy(ph = this.ph(), now = Date.now()) {
    if (!imOn(this.cfg)) return '⚙ 꺼짐';
    if (!isScalp(this.cfg)) return '⚡스캘핑 아님';
    if (ph?.phase !== 'trade') return '장 마감 (매매 시간 아님)';
    if (this.st.kill) return '새 매수 멈춤';
    if (['constrained', 'stopped'].includes(this.brakeLevel)) return '서킷 브레이커';
    const hp = this.hourPaused?.(); if (hp) return `쉬는 시간: ${hp}`;
    if (!this.llm?.ready) return 'AI 키 없음';
    if (this.st.credit || this.st.day.aiKRW >= this.cfg.aiDailyBudgetKRW || this.creditWait?.()) return 'AI 예산 다 씀';
    if (!this.imOffC || now - this.imOffC.at >= 60e3 || now < this.imOffC.at) this.imOffC = { at: now, off: J.entryOff(this.cfg, 'instant', now) }; // 1분에 한 번만 셈
    const off = this.imOffC.off; if (off) return `즉시 회의 매수 성적 나빠 쉼 (${off.why || '성적'})`;
    const au = this.st.auto; if (au?.on && au.maxBuys && au.bought >= au.maxBuys) return '오토 모드 매수 다 씀';
    const b = this.block(ph); if (b) return b;
    return '';
  },
  // 보유·후보 (실시간 신호를 볼 코인)
  imWatchMs() {
    return [...new Set([...this.st.positions.map(p => p.market), ...(this.st.watch?.coins || []).map(c => c.m), ...(this.st.waits || []).map(w => w.market)])].filter(Boolean);
  },
  imSigs(now = Date.now()) {
    const held = new Set(this.st.positions.map(p => p.market)), out = [];
    try { if (this.imUp && this.cfg.upbit !== false) out.push(...upSigs(this.imUp, m => this.up?.info(m, now), Object.keys(this.imUp.h.at(-1)?.px || {}), now)); } catch { /* 다음에 */ }
    try { if (this.imBn && this.cfg.binance !== false) out.push(...bnSigs(this.imBn, m => this.bn?.info(m, now), Object.keys(this.imBn.h.at(-1)?.px || {}), now)); } catch { /* 다음에 */ }
    try { out.push(...rtSigs(this.imRt || {}, this.imWatchMs(), held, now)); } catch { /* 다음에 */ }
    for (const c of this.imCand || []) if (now - c.at <= IM.candMs) out.push(c);
    return out.map(s => ({ ...s, px: fin(s.px) ? s.px : this.prices?.[s.m] ?? null }));
  },
  // 지킴을 통과한 첫 신호 (보유 코인은 ⚡ 실시간만 · 업비트 공지·🛡·재회의 등 코인 막힘은 건너뜀)
  imPick(now = Date.now(), ph = this.ph(), sigs = null) {
    const g = this.imG(now), held = new Set(this.st.positions.map(p => p.market));
    for (const s of sigs || this.imSigs(now)) {
      if (held.has(s.m) && s.src !== 'rt') continue;
      if (this.st.upBlock?.[s.m] > now) continue;
      try { if (this.block(ph, s.m, null, true, true)) continue; } catch { continue; }
      if (!imGuard(g, s, now).ok) continue;
      return s;
    }
    return null;
  },
  // ① 시완 가벼운 훑기 (기다리지 않음): 지난 스캔 코인 6개씩 돌아가며 5분봉 한 번씩 (+ 장면용 BTC)
  async imScan(now = Date.now()) {
    if (this.imScanning) return null;
    this.imScanning = true; this.imScanAt = now;
    try {
      const held = new Set(this.st.positions.map(p => p.market));
      const list = (this.st.watch?.coins || []).map(c => c.m).filter(m => m && m !== 'KRW-BTC' && !held.has(m));
      if (!list.length) { this.imCand = []; return []; }
      const i0 = (this.imScanI || 0) % list.length, ms = [...list.slice(i0), ...list.slice(0, i0)].slice(0, IM.scanN); this.imScanI = i0 + ms.length;
      const sOn = suOn(this.cfg) && (() => { try { return suReady(); } catch { return false; } })(), an = this.cfg.analog !== false;
      if (!sOn && !an) { this.imCand = []; return []; }
      const series = [];
      for (const m of ms) { try { const bars = normCandles(await this.api.candles(m, 5, 200)); if (bars.length) series.push({ market: m, bars }); } catch { /* 그 코인만 */ } }
      const btc = an ? normCandles(await this.api.candles('KRW-BTC', 5, 200).catch(() => [])) : null;
      let floor = SU.margin; try { floor = bsKnobs(this.cfg).ev; } catch { /* 기본 */ }
      const rows = scanRows(series, { rt: roundTripPct(this.cfg), floor, su: sOn, st: sOn ? suState() : null, cap: stopCapOf(this.cfg), buyCap: capOf(this.cfg), analog: an, btc, noise: (() => { try { return J.noiseFactor().x; } catch { return 1; } })(), cal: k => { try { return J.anCalibrate(k); } catch { return k; } } });
      this.imFloor = floor;
      this.imCand = rows.map(r => ({ ...r, at: now }));
      return this.imCand;
    } finally { this.imScanning = false; }
  },
  // 즉시 회의로 산 보유 → 출처별 매수 수 (한 번만 셈)
  imBuys(now = Date.now()) {
    const g = this.imG(now); let n = 0;
    for (const p of this.st.positions) {
      if (p.via !== 'instant' || p.imC) continue;
      p.imC = 1; const src = g.log.filter(x => x.m === p.market).at(-1)?.src || 'rt';
      g.buy[src] = (g.buy[src] || 0) + 1; g.tot.buy = (g.tot.buy || 0) + 1; n++;
    }
    if (n) { this.imSave(); this.save?.(); }
    return n;
  },
  async imRun(sig, now = Date.now()) {
    const g = this.imG(now);
    imRecord(g, sig, now); g.q = null; this.imSave();
    const name = this.names?.[sig.m] || sig.m.slice(4), text = imText(sig, name, sig.src === 'setup' ? this.imFloor : null);
    await this.earlyMeet({ kind: 'instant', focus: [{ market: sig.m, name, im: sig.src, ...(sig.src === 'setup' && sig.kind === 'su' ? { su: { id: sig.id, ev: sig.ev } } : {}) }], who: IM_WHO[sig.src] || 'SIM', text });
    return sig;
  },
  // 5초 점검마다: 막힘 → 훑기 시작 → 신호 → (바쁘면 줄 세움) → 열기
  async imTick(ph = this.ph(), free = false, now = Date.now()) {
    if (!imOn(this.cfg) || !isScalp(this.cfg)) { this.imWhy = ''; return null; }
    const g = this.imG(now);
    try { this.imBuys(now); } catch { /* 셈만 */ }
    // 할 일이 없으면(신호·줄·훑기 없음) 막힘 확인도 1분에 한 번만 (현황판 표시용 · 5초마다 무거운 확인 안 함)
    const sigs = this.imSigs(now), scanDue = !this.busy && !this.imScanning && now - (this.imScanAt || 0) >= IM.scanMs && now - (this.st.lastCycle || 0) >= IM.scanAfterMs;
    if (!sigs.length && !g.q && !scanDue && now - (this.imWhyAt || 0) < 60e3 && now >= (this.imWhyAt || 0)) return null;
    const why = this.imBlockWhy(ph, now);
    this.imWhy = why; this.imWhyAt = now;
    if (why) { if (g.q) { g.q = null; this.imSave(); } return null; }
    if (scanDue) this.imScan(now).catch(() => { this.imScanning = false; });
    const sig = sigs.length ? this.imPick(now, ph, sigs) : null;
    const idle = free && !this.busy && !this.st.pending && !(this.buyN > 0);
    if (!idle) { if (sig && imQueue(g, sig, now)) { this.imSave(); this.log?.(`${imText(sig, this.names?.[sig.m], sig.src === 'setup' ? this.imFloor : null).replace('→ 즉시 회의', '→ 회의 끝나면 바로')}`); } return null; }
    let go = null;
    if (g.q) { const q = g.q.sig; if (now - g.q.at <= IM.qMs && imGuard(g, q, now).ok && !(this.st.upBlock?.[q.m] > now) && !(() => { try { return this.block(ph, q.m, null, true, true); } catch { return 'x'; } })()) go = q; g.q = null; }
    go ||= sig;
    if (!go) return null;
    return this.imRun(go, now);
  },
  imInfo() { return { why: this.imWhy || '' }; },
};
