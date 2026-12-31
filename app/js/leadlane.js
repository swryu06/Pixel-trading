// ⚡ v211 선행 신호 코드 매수 길 — 그림자 먼저 (대표님 결정: '그림자 먼저')
//  자료: 이미 받는 업비트·바이낸스 감시(10~15초마다 · this.up / this.bn · 빗썸 가격도 같이) → 새 요청 0 (신호가 나면 그 코인 호가 1번 + 5분봉 1번)
//  신호: 업비트(원화) 또는 바이낸스(BTC 환산 원화)가 3분 안에 +0.8%↑ · 빗썸은 그중 50% 못 따라옴 · 남은 차이 ≥ 왕복 비용 × 2
//        · 빗썸 1~3호가 매도 깊이 ≥ 살 금액 × 5 · BTC 15분 −0.3% 아래로 빠지는 중 아님 · 두 거래소 평소 차이가 이상한 코인(±8% 밖)은 뺌 · 같은 코인 30분에 한 번
//  그림자: 빗썸 매도호가에 샀다고 적고 (손절·목표 = 스캘핑 계획 scalpPlan(5분 ATR) · 손절 1.2% 상한) → 65분 뒤 1분봉으로 ⚡ 빠른 돌파와 같은 재시뮬(scoreFast) 채점
//  실전: 채점 40줄↑ · 비용 뺀 평균 > 0 · t ≥ 2 · 🧪 운 거르기(앞학습·뒤시험) 통과일 때만 → 크기 ×0.5 로 📢📦 코드 매수 공통 길(codeBuy)
//        (block · 매수 잠금 · ⚡ 빠른 돌파와 잠금 같이 씀(fastIn ↔ codeIn) · 📖 호가 · 🧱 벽 · 주문 직전 확인 · 🧭 유형 쉼 그대로 · 하루 6번 · 보유 1개)
//        · 켠 뒤 평균이 0 이하로 떨어지면 다시 그림자만
import { refLive } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { scoreFast, FAST } from './fastlane.js';
import { scalpPlan, isScalp, SCALP } from './sim.js';
import { roundTripPct, sizePlan } from './risk.js';
import { normCandles } from './ta.js';
import { isStable, laneWarn } from './market.js';
import { kstTo } from './entry.js';
import { statA, aggSum, verdict } from './robust.js';
import { depthOf } from './thincoin.js';
import * as J from './journal.js';
import * as S from './store.js';
import { clBad } from './codelane.js'; // 🔧 v211 검사: 큰 악재 (s2cTry·📢 과 같게)

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
export const LD = Object.freeze({
  winMs: 180e3, movePct: 0.8, followK: 0.5, gapK: 2, depthK: 5, coolMin: 30, everyMs: 15e3, freshMs: 30e3, minPts: 3,
  key: 'leadLog', keep: 300, scoreMin: 65, scoreMaxH: 16, perScore: 3,
  minN: 40, tMin: 2, sizeK: 0.5, maxDay: 6, maxOpen: 1, via: 'lead', gapSane: Object.freeze([-8, 8]),
});
try { J.ENTRY_LABEL.lead = '⚡ 선행 신호 코드 매수'; } catch { /* 이름표 */ }

// 3분 안 움직임 (순수): h = [{ at, up:{m:원화}, bt:{m:원화} }] → { mv(선행 %), bt(빗썸 %), follow, gap(남은 %), lo } | null
export function leadMove(h, m, now = Date.now(), P = LD) {
  const pts = (h || []).filter(x => x && now - x.at <= P.winMs && x.at <= now + 1e3 && x.up?.[m] > 0 && x.bt?.[m] > 0);
  if (pts.length < P.minPts) return null;
  const last = pts.at(-1); if (now - last.at > P.freshMs) return null;
  let lo = pts[0]; for (const x of pts.slice(0, -1)) if (x.up[m] < lo.up[m]) lo = x;
  const mv = (last.up[m] / lo.up[m] - 1) * 100, bt = (last.bt[m] / lo.bt[m] - 1) * 100;
  return { mv: r3(mv), bt: r3(bt), follow: mv > 0 ? r3(bt / mv) : 1, gap: r3(mv - bt), lo: lo.at, px: last.bt[m] };
}
// 평소 두 거래소 차이가 이상하지 않나 (같은 이름 다른 코인 거르기)
export function leadSane(h, m, P = LD) {
  const gs = (h || []).filter(x => x.up?.[m] > 0 && x.bt?.[m] > 0).map(x => (x.bt[m] / x.up[m] - 1) * 100).sort((a, b) => a - b);
  if (gs.length < 5) return false;
  const u = gs[gs.length >> 1]; return u >= P.gapSane[0] && u <= P.gapSane[1];
}
// 후보 (순수): srcs = [{ src:'upbit'|'binance', h }] · rt 왕복 % · skip(m) → [{ m, src, mv, bt, gap, … }] (남은 차이 큰 순)
export function leadSigs(srcs, now = Date.now(), rt = 0.2, skip = () => false, P = LD) {
  const best = {};
  for (const { src, h } of srcs || []) {
    const last = h?.at?.(-1); if (!last) continue;
    for (const m of Object.keys(last.up || {})) {
      if (m === 'KRW-BTC' || isStable(m) || skip(m)) continue;
      const x = leadMove(h, m, now, P);
      if (!x || !(x.mv >= P.movePct) || !(x.follow < P.followK) || !(x.gap >= P.gapK * rt)) continue;
      if (!leadSane(h, m, P)) continue;
      if (!best[m] || x.gap > best[m].gap) best[m] = { m, src, ...x };
    }
  }
  return Object.values(best).sort((a, b) => b.gap - a.gap);
}
// ── 기록 ──
export const leadLog = () => { try { const l = load(LD.key, []); return Array.isArray(l) ? l : []; } catch { return []; } };
export function logLead(e) { save(LD.key, [...leadLog(), e].slice(-LD.keep)); return e; }
export function leadMark(at, m, o) { const l = leadLog(), e = l.find(x => x.at === at && x.m === m); if (!e) return false; Object.assign(e, o); save(LD.key, l); return true; }
export const leadDue = (now = Date.now(), l = leadLog()) => l.filter(e => e.net == null && !e.x && now - e.at >= LD.scoreMin * 60e3 && now - e.at <= LD.scoreMaxH * 3600e3);
// 증명 (순수): 채점된 그림자 줄 → { n, m, t, rb, ok, why }
export function leadProof(l = leadLog(), P = LD) {
  const rows = (l || []).filter(e => fin(e?.net)); // 실전으로 산 신호도 같은 그림자 채점 (켠 뒤 나빠지면 다시 그림자)
  const st = statA(aggSum(rows.map(e => [1, e.net, e.net * e.net])));
  let why = '', ok = false, rb = null;
  if (st.n < P.minN) why = `${st.n}/${P.minN}줄`;
  else if (!(st.m > 0)) why = `평균 ${st.m}% ≤ 0`;
  else if (!(st.t >= P.tMin)) why = `t ${st.t} < ${P.tMin}`;
  else { try { rb = verdict(rows.map(e => ({ t: e.at, net: e.net }))); } catch { rb = null; } if (rb?.st !== 'ok') why = `🧪 운 거르기 ${rb?.st === 'fail' ? '✗' : '표본 부족'}`; else { ok = true; why = `${st.n}줄 평균 +${st.m}% · t ${st.t} · 🧪 ✓`; } }
  return { n: st.n, m: st.m, t: st.t, rb: rb?.st || null, ok, why };
}
export const leadOn = cfg => !!cfg && cfg.leadLane !== 'off' && isScalp(cfg) && cfg.mode !== 'hand';
// 📋 현황판 한 줄
export function leadBoard(cfg = {}, l = leadLog(), now = Date.now()) {
  if (!leadOn(cfg)) return `⚡ 선행 신호 코드 매수: 꺼짐${cfg?.leadLane === 'off' ? ' (설정)' : ' (스캘핑 아님)'}`;
  const p = leadProof(l), wait = l.filter(e => e.net == null && !e.x && now - e.at <= LD.scoreMaxH * 3600e3).length, day = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  return `⚡ 선행 신호 코드 매수 (업비트·바이낸스 3분 +${LD.movePct}%↑ · 빗썸 50% 못 따라옴): ${p.ok ? `실전 ×${LD.sizeK}` : `그림자 ${Math.min(p.n, LD.minN)}/${LD.minN}`}${p.n ? ` · 평균 ${p.m > 0 ? '+' : ''}${p.m}% · t ${p.t}` : ''} · 오늘 신호 ${l.filter(e => day(e.at) === day(now)).length} · 채점 대기 ${wait}${p.ok ? '' : ` · 켜기: 40줄↑ 평균 > 0 · t ≥ 2 · 🧪 통과 (${p.why})`}`;
}

// 🔧 v222 주문 직전 값 확인: 본 매도호가(e.px)에서 남은 차이(e.gap)의 절반보다 많이 오르면 안 삼 (모르면 안 삼) → '' | 이유
export const leadMaxMove = e => Math.max(0.05, r3((+e?.gap || 0) / 2));
export function leadDrift(e, ask) {
  if (!(ask > 0) || !(e?.px > 0)) return '호가 모름';
  const up = (ask / e.px - 1) * 100;
  return up > leadMaxMove(e) + 1e-9 ? `본 값에서 ${r3(up)}% 올라 남은 차이를 먹음` : '';
}

export const methods = {
  // tick 에서 (기다리지 않음): 15초마다 신호 찾기 · 5분마다 채점
  leadTick(now = Date.now()) {
    if (!leadOn(this.cfg) || this.leadRun) return null;
    if (!this.leadScoring && now - (this.leadScored || 0) > 5 * 60e3) { this.leadScored = now; this.leadScoring = true; this.leadScore(now).catch(() => {}).finally(() => { this.leadScoring = false; }); }
    if (now - (this.leadAt || 0) < LD.everyMs) return null;
    this.leadAt = now; this.leadRun = true;
    return this.leadScan(now).catch(() => null).finally(() => { this.leadRun = false; });
  },
  async leadScan(now = Date.now()) {
    const srcs = [['upbit', this.up], ['binance', this.bn]].filter(([, L]) => L?.h?.length).map(([src, L]) => ({ src, h: L.h }));
    if (!srcs.length) return null;
    const log = leadLog(), rt = roundTripPct(this.cfg), held = new Set((this.st?.positions || []).map(p => p.market));
    const cs = leadSigs(srcs, now, rt, m => held.has(m) || log.some(e => e.m === m && now - e.at < LD.coolMin * 60e3));
    if (!cs.length) return null;
    const btc = this.btc15?.(now);
    if (fin(btc) && btc <= FAST.btcMin) return null; // BTC 가 빠지는 중이면 선행 신호를 안 믿음
    const c = cs[0], ob = await this.api.orderbook([c.m]).catch(() => null), u = ob?.[0]?.orderbook_units?.[0], ask = +u?.ask_price, bid = +u?.bid_price;
    if (!(ask > 0)) return null;
    let atrPct = 0.4; try { const b5 = normCandles(await this.api.candles(c.m, 5, 30)), xs = b5.slice(-15); if (xs.length >= 5) { let s = 0; for (let i = 1; i < xs.length; i++) s += Math.max(xs[i].high - xs[i].low, Math.abs(xs[i].high - xs[i - 1].close), Math.abs(xs[i].low - xs[i - 1].close)); atrPct = s / (xs.length - 1) / xs.at(-1).close * 100; } } catch { atrPct = 0.4; }
    const pl = scalpPlan(atrPct, rt), stopPct = r2(Math.min(pl.stopPct, SCALP.stopMax)), targetPct = r2(pl.targetPct);
    let krw = 0; try { krw = Math.floor(sizePlan({ price: ask, plan: { stop_price: ask * (1 - stopPct / 100), target_price: ask * (1 + targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: this.cfg, equity: Math.min(this.equity(), this.cfg.capitalKRW * 2), cash: this.equity(), guardMult: 1, scalp: true }).krw * LD.sizeK); } catch { krw = 0; }
    if (!(krw > 0)) krw = 5000;
    const depth = depthOf(ob?.[0]), sp = bid > 0 ? r3((ask - bid) / ((ask + bid) / 2) * 100) : null;
    // 빗썸 매도호가 기준으로 남은 차이 다시 (호가가 이미 따라갔으면 안 셈)
    const gapAsk = r3(c.mv - (c.px > 0 ? (ask / c.px - 1) * 100 + c.bt : c.bt));
    const e = { at: now, m: c.m, src: c.src === 'upbit' ? 'u' : 'b', mv: c.mv, bt: c.bt, gap: gapAsk, px: ask, stopPct, targetPct, ...(fin(sp) ? { sp } : {}), dp: Math.round(depth), krw };
    if (!(gapAsk >= LD.gapK * rt)) return null; // 매도호가로 사면 남는 게 모자람
    if (!(depth >= LD.depthK * krw)) return null; // 얇음
    logLead(e);
    const lp = leadProof();
    if (refLive('leadLane', lp.ok, () => ({ t: lp.t, df: lp.n - 1, rows: leadLog().filter(x => fin(x?.net)).map(x => ({ m: x.m, at: x.at, v: x.net })) }), { ko: '📢 선행 따라잡기', now })) { try { e.live = 1; leadMark(e.at, e.m, { live: 1 }); await this.leadBuy(e, now); } catch { /* 그림자는 남음 */ } }
    return e;
  },
  // 실전 (증명된 뒤): 📢📦 코드 매수 공통 길 · ×0.5
  async leadBuy(e, now = Date.now()) {
    const name = this.names?.[e.m] || e.m.slice(4);
    if (!(this.autoOn || this.scalpAuto)) return null;
    if (this.fastIn === e.m || this.fastChk?.[e.m] > now - 2 * 60e3) return null; // ⚡ 빠른 돌파가 이 코인을 보는 중
    if ((this.st.day?.lead || 0) >= LD.maxDay) { this.log?.(`⚡ ${name}: 선행 신호 매수 안 함 (오늘 ${LD.maxDay}번 다 씀)`); return null; }
    if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === LD.via).length >= LD.maxOpen) return null;
    // 🔧 v211 검사: 빗썸 유의 종목 · 큰 악재 (급등 코인을 잡는 길이라 유의에 걸리기 쉬움) · 유의 목록을 못 읽으면 안 삼
    let bad = ''; try { bad = clBad(e.m, name, S.load('newsCache', null), S.load('newsLog', null) || [], now); } catch { bad = ''; }
    if (!bad && this.api?.warnings) bad = await laneWarn(this.api, e.m); // 🩹 v226.15 유의 기억 갱신 · 투자유의도
    if (bad) { this.log?.(`⚡ ${name}: 선행 신호 매수 안 함 (🚫 ${bad})`); return null; }
    // 🔧 v222 봉·유의 목록을 기다린 사이 빗썸이 따라왔으면 안 삼: 지금 매도호가가 본 값보다 남은 차이의 절반 넘게 올랐거나 모르면
    { let a2 = 0; try { const ob = await this.api.orderbook([e.m]); a2 = +ob?.[0]?.orderbook_units?.[0]?.ask_price; } catch { a2 = 0; }
      const dr = leadDrift(e, a2); if (dr) { this.log?.(`⚡ ${name}: 선행 신호 매수 안 함 (${dr})`); return null; } }
    const r = await this.codeBuy({ m: e.m, name, px: e.px, maxMove: leadMaxMove(e), last: e.px, depth: e.dp, stopPct: e.stopPct, targetPct: e.targetPct, sizeK: LD.sizeK, via: LD.via, tag: '⚡', who: 'BLITZ', spread: e.sp, scalp: true,
      text: `⚡ 선행 신호: ${name} ${e.src === 'u' ? '업비트' : '바이낸스'}가 3분 새 +${e.mv}% · 빗썸 ${e.bt > 0 ? '+' : ''}${e.bt}% → 그림자 증명을 통과한 길이라 작게 바로 삽니다`,
      thesis: `⚡ 선행 신호: ${e.src === 'u' ? '업비트' : '바이낸스'} +${e.mv}% · 빗썸 ${e.bt}% · 남은 차이 ${e.gap}%` }, now,
    () => { this.st.day.lead = (this.st.day.lead || 0) + 1; return () => { this.st.day.lead = Math.max(0, (this.st.day.lead || 0) - 1); }; });
    return r?.pos ? r : null;
  },
  // 채점 (5분마다 최대 3줄 · 1분봉 1번씩)
  async leadScore(now = Date.now()) {
    for (const e of leadLog().filter(x => x.net == null && !x.x && now - x.at > LD.scoreMaxH * 3600e3)) leadMark(e.at, e.m, { x: 1 });
    const due = leadDue(now).slice(0, LD.perScore);
    if (!due.length) return 0;
    const rt = roundTripPct(this.cfg), rtOf = (m, sp) => J.roundTrip(this.cfg, m, sp);
    let n = 0;
    for (const e of due) {
      try {
        const s = scoreFast(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 130 * 60e3)))), rt, rtOf, 0);
        if (!s) throw new Error('봉 모자람');
        leadMark(e.at, e.m, s); n++;
      } catch { leadMark(e.at, e.m, (e.tries || 0) >= 1 ? { x: 1 } : { tries: (e.tries || 0) + 1 }); }
    }
    return n;
  },
};
