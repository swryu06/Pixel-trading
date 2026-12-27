// 📦 v204 박스권 그리드 (실전 '그냥 해보기' · 작게 · 상한 · 코드만 · AI 0원)
//  박스 찾기: 15분봉 최근 6시간(24개) 고가·저가 상자 · 폭 ≥ 왕복 비용 ×3 · ≥ 1.2% (6% 넘으면 상자 아님)
//   · 위·아래 각각 2번↑ 닿음(서로 떨어진 봉) · 추세 기울기 작음(6시간 움직임 ≤ 폭의 30%) · 지금 상자 안
//  매매: 아래 25% 안에서 삼 → 위 25%(상자 75% 선)에서 팖 · 다시 내려오면 또 (같은 코인 되풀이)
//   · 그리드 코인 동시 2개까지 · 크기 ×0.5 · 손절 = 상자 아래 − 0.5×ATR (상자 깨짐) → 판 뒤 그 코인 6시간 안 봄 · 최대 6시간 보유
//   · 하루 그리드 손실 한도 (하루 손실 한도의 30%) 넘으면 오늘 새 그리드 안 삼
//   · 매수 유형 'grid' (🧭 성적 쉼) + 최근 그리드 15번 합계가 마이너스면 3일 쉼 (자동으로 꺼짐)
//  안전 길은 codebuy.js 그대로 (브레이커 · 하루 손실 · 보유 수 · 🛡 · 🕒 · 📅)
import { normCandles, bookImbalance } from './ta.js';
import { roundTripPct } from './risk.js';
import { isStable } from './market.js';
import { capOf } from './setups.js';
import * as J from './journal.js';
import * as S from './store.js';
import { TF, tickPct, bookTick } from './tickfix.js'; // 📐 v228.111 호가 단위
import { ggCheck, ggStep, ggCount, GG_KO } from './gridguard.js'; // 🛠 v228.106 그리드 손해 줄이기 (⚙ gridGuard · 그림자 → 증명 → 실전)

export const GRID = Object.freeze({ n: 24, minN: 16, minW: 1.2, maxW: 6, costX: 3, touchZ: 0.15, touchN: 2, slopeK: 0.3, buyZ: 0.25, sellZ: 0.75, atrK: 0.5, atrN: 14,
  maxCoins: 2, sizeK: 0.5, banH: 6, maxMin: 360, dayLossK: 0.3, lastN: 15, offDays: 3, everyMs: 60e3, scanN: 3, boxMs: 15 * 60e3, spMax: 0.3, key: 'gridState' });
export const gridOn = cfg => !!cfg && cfg.grid !== 'off';
J.ENTRY_LABEL.grid ||= '📦 박스 매매';
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;

export function atrOf(bars, n = GRID.atrN) {
  const xs = bars.slice(-n - 1); if (xs.length < 2) return null;
  let s = 0; for (let i = 1; i < xs.length; i++) s += Math.max(xs[i].high - xs[i].low, Math.abs(xs[i].high - xs[i - 1].close), Math.abs(xs[i].low - xs[i - 1].close));
  return s / (xs.length - 1);
}
// 서로 떨어진 닿음 수 (붙은 봉은 한 번)
const touches = flags => { let n = 0, prev = false; for (const f of flags) { if (f && !prev) n++; prev = f; } return n; };
// 15분봉(오름차순) → 상자 { hi, lo, w(%), atr, slope, top, bot } | { no: 이유 }
export function gridBox(bars, rt = 0.2, P = GRID) {
  const xs = (bars || []).filter(b => b.high > 0 && b.low > 0 && b.close > 0).slice(-P.n);
  if (xs.length < P.minN) return { no: '봉 모자람' };
  const hi = Math.max(...xs.map(b => b.high)), lo = Math.min(...xs.map(b => b.low)), w = (hi / lo - 1) * 100, span = hi - lo;
  if (w < Math.max(P.minW, rt * P.costX)) return { no: `폭 ${r2(w)}% 좁음` };
  if (w > P.maxW) return { no: `폭 ${r2(w)}% 넓음` };
  const top = touches(xs.map(b => b.high >= hi - span * P.touchZ)), bot = touches(xs.map(b => b.low <= lo + span * P.touchZ));
  if (top < P.touchN || bot < P.touchN) return { no: `닿음 위 ${top} · 아래 ${bot}` };
  const n = xs.length, mx = (n - 1) / 2, my = xs.reduce((s, b) => s + b.close, 0) / n;
  let sxy = 0, sxx = 0; xs.forEach((b, i) => { sxy += (i - mx) * (b.close - my); sxx += (i - mx) ** 2; });
  const slope = sxx ? sxy / sxx : 0, drift = Math.abs(slope * (n - 1)) / span;
  if (drift > P.slopeK) return { no: `기울기 ${r2(drift)} (추세)` };
  const last = xs.at(-1).close;
  if (last > hi || last < lo) return { no: '상자 밖' };
  const atr = atrOf(xs);
  return { hi, lo, w: r2(w), atr, slope: r2(drift), top, bot };
}
// 🔧 v204 검사: 닫힌 봉만 (지금 만들어지는 봉이 상자를 넓히면 지지선이 깨지는 순간에 삼) · 봉 시각(KST)을 모르면 마지막 봉을 뺌
export function gridClosed(bars, now = Date.now(), P = GRID) {
  const xs = bars || [], ms = xs.map(b => Date.parse(String(b?.t) + '+09:00'));
  if (!xs.length) return [];
  if (ms.every(Number.isFinite)) return xs.filter((b, i) => ms[i] + P.boxMs <= now);
  return xs.slice(0, -1);
}
// 지금 가격으로 살 자리인가 → { buy, sell, stop, stopPct, tgtPct } | { no }
export function gridPlan(box, px, rt = 0.2, cap = 3, P = GRID) {
  if (!box || box.no || !(px > 0)) return { no: box?.no || '상자 없음' };
  const span = box.hi - box.lo, zoneTop = box.lo + span * P.buyZ;
  if (px > zoneTop) return { no: '아래 25% 밖' };
  if (px < box.lo) return { no: '상자 아래' };
  const sell = box.lo + span * P.sellZ, stop = box.lo - (box.atr || 0) * P.atrK;
  const stopPct = r2((1 - stop / px) * 100), tgtPct = r2((sell / px - 1) * 100);
  if (!(stopPct > 0) || stopPct > cap) return { no: `손절 −${stopPct}% > 한도 ${cap}%` };
  if (tgtPct < rt * 2) return { no: `목표 +${tgtPct}% < 비용 ×2` };
  return { sell, stop, stopPct, tgtPct };
}
export const gridBlank = () => ({ ban: {}, seen: {}, off: null, day: '', n: { buy: 0, sell: 0 } });
export function gridLoad() {
  let g; try { g = S.load(GRID.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = gridBlank();
  g.ban ||= {}; g.seen ||= {}; g.n ||= { buy: 0, sell: 0 }; g.off ??= null;
  return g;
}
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 그리드 거래 (지금 모드 · 수동 정리 뺌)
export const gridTrades = (mode, ts = J.trades()) => (ts || []).filter(t => t.via === 'grid' && !t.gone && (t.mode || 'dry') === (mode || 'dry'));
// 성적 쉼: 최근 15번 합계 % 가 마이너스면 3일 쉼 (쉰 뒤엔 그 뒤 거래로 새로 셈)
export function gridPerf(g, ts, now = Date.now(), P = GRID) {
  if (g.off?.until > now) return { off: true, why: g.off.why, until: g.off.until };
  const since = g.off?.at || 0, a = ts.filter(t => Date.parse(t.at) > since).slice(-P.lastN);
  if (a.length < P.lastN) return { off: false, n: a.length };
  const sum = r2(a.reduce((s, t) => s + (t.pct || 0), 0));
  if (sum < 0) { g.off = { at: now, until: now + P.offDays * 86400e3, why: `최근 ${a.length}번 합계 ${sum}%` }; return { off: true, why: g.off.why, until: g.off.until, changed: true }; }
  return { off: false, n: a.length, sum };
}
// 오늘 그리드 손익 (원)
export const gridDayPnl = (ts, now = Date.now()) => ts.filter(t => kstDay(Date.parse(t.at)) === kstDay(now)).reduce((s, t) => s + (t.pnl || 0), 0);
export function gridBoardText(g, cfg = {}, info = {}) {
  if (!gridOn(cfg)) return '📦 박스 매매: 꺼짐 (설정)';
  const boxes = Object.entries(info.boxes || {}).filter(([, b]) => b && !b.no).map(([m, b]) => `${info.names?.[m] || m.slice(4)} ${b.w}%`);
  return `📦 박스 매매 (그냥 해보기 · 작게): 보유 ${info.held || 0}/${GRID.maxCoins} · 산 ${g?.n?.buy || 0}번 · 오늘 ${Math.round(info.day || 0).toLocaleString()}원${boxes.length ? ` · 상자: ${boxes.slice(0, 4).join(', ')}` : ''}${g?.off?.until > (info.now || Date.now()) ? ` · 쉼: ${g.off.why}` : ''}${info.why ? ` · 지금 안 삼: ${info.why}` : ''}`;
}

export const methods = {
  gridG() { return (this.gridSt ||= gridLoad()); },
  gridSave() { try { S.save(GRID.key, this.gridSt); } catch { /* 기록만 */ } },
  // 상자 깨짐(손절)으로 판 그리드 코인 → 6시간 안 봄 (거래 일지에서 한 번만)
  gridBans(now = Date.now()) {
    const g = this.gridG(), ts = gridTrades(this.cfg.mode);
    for (const t of ts.slice(-20)) {
      const at = Date.parse(t.at); if (!(now - at < GRID.banH * 3600e3) || g.seen[t.pid]) continue;
      g.seen[t.pid] = 1;
      if (t.why === 'stop' || t.why === 'trailstop' || (t.pct ?? t.pnl ?? 0) < 0) { g.ban[t.market] = at + GRID.banH * 3600e3; this.log?.(`📦 박스 매매: ${t.name} ${t.why === 'stop' || t.why === 'trailstop' ? '상자가 깨져' : '손실로'} 팔았어요 → ${GRID.banH}시간 이 코인 안 봄`); } // 🔧 v204 검사: 시간·끊음 손실로 판 뒤에도 6시간 안 봄
      else g.n.sell++;
    }
    for (const k of Object.keys(g.seen)) if (!ts.some(t => t.pid === k && now - Date.parse(t.at) < 2 * GRID.banH * 3600e3)) delete g.seen[k];
    for (const [m, u] of Object.entries(g.ban)) if (!(u > now)) delete g.ban[m];
  },
  // 지금 새 그리드를 못 사는 이유 ('' 이면 됨)
  gridWhy(now = Date.now()) {
    if (!gridOn(this.cfg)) return '⚙ 꺼짐';
    if (this.cfg.mode === 'hand') return '직접 주문 모드';
    if (this.st.kill) return '새 매수 멈춤';
    const g = this.gridG(), ts = gridTrades(this.cfg.mode);
    const pf = gridPerf(g, ts, now);
    if (pf.changed) { this.gridSave(); this.ui?.say?.('SIM', `📦 박스 매매를 ${GRID.offDays}일 쉽니다: ${pf.why}.`); }
    if (pf.off) return `성적 쉼 (${pf.why})`;
    const lim = (this.st.day?.startEquity || this.cfg.capitalKRW || 0) * (this.cfg.dailyLossPct || 2) / 100 * GRID.dayLossK, day = gridDayPnl(ts, now);
    if (lim > 0 && day <= -lim) return `오늘 그리드 손실 ${Math.round(day).toLocaleString()}원 (한도 −${Math.round(lim).toLocaleString()}원)`;
    if ((this.openAll?.() || this.st.positions || []).filter(p => p.via === 'grid').length >= GRID.maxCoins) return `그리드 보유 ${GRID.maxCoins}개 다 참`;
    return '';
  },
  // 볼 코인: 지난 스캔 코인 + 즐겨찾기 (스테이블·보유·금지·업비트 공지 막힘 뺌)
  gridList(now = Date.now()) {
    const g = this.gridG(), held = new Set(this.st.positions.map(p => p.market));
    const ms = [...(this.st.watch?.coins || []).map(c => c.m), ...(this.cfg.favorites || []).map(s => `KRW-${s}`)];
    return [...new Set(ms)].filter(m => m && m !== 'KRW-BTC' && !isStable(m) && !held.has(m) && !(g.ban[m] > now) && !(this.st.upBlock?.[m] > now));
  },
  // 1분마다 (기다리지 않음 · 겹치면 건너뜀): 상자 몇 개 새로 봄 → 살 자리면 삼
  gridTick(now = Date.now()) {
    if (!gridOn(this.cfg) || this.gridBusy || now - (this.gridAt || 0) < GRID.everyMs) return null;
    this.gridAt = now; this.gridBusy = true;
    return this.gridRun(now).catch(e => { this.log?.(`📦 박스 매매 확인 실패: ${e.message}`); return null; }).finally(() => { this.gridBusy = false; });
  },
  async gridRun(now = Date.now()) {
    this.gridBans(now);
    if (now - (this.ggAt || 0) >= 10 * 60e3) { this.ggAt = now; try { const g = ggStep(this.cfg, gridTrades(this.cfg.mode), now); if (g?.say) this.log?.(g.say); } catch { /* 🛠 v228.106 기록만 */ } }
    const why = this.gridWhy(now); this.gridWhyNow = why;
    if (why) { this.gridSave(); return null; }
    const rt = roundTripPct(this.cfg), boxes = (this.gridBoxes ||= {}), list = this.gridList(now);
    // 상자: 오래된 것부터 3개 새로
    const stale = list.filter(m => !(boxes[m] && now - boxes[m].at < GRID.boxMs)).slice(0, GRID.scanN);
    for (const m of stale) { try { boxes[m] = { ...gridBox(gridClosed(normCandles(await this.api.candles(m, 15, 40)), now), rt), at: now }; } catch { boxes[m] = { no: '봉 못 받음', at: now }; } }
    for (const m of Object.keys(boxes)) if (!list.includes(m) && now - boxes[m].at > GRID.boxMs) delete boxes[m];
    const cap = capOf(this.cfg);
    for (const m of list) {
      const b = boxes[m]; if (!b || b.no) continue;
      const px0 = this.prices?.[m] ?? this.polls?.at?.(-1)?.px?.[m];
      if (!(px0 > 0) || gridPlan(b, px0, rt, cap).no) continue;
      const ob = (await this.api.orderbook([m]).catch(() => null))?.[0], u = ob?.orderbook_units?.[0], bi = bookImbalance(ob), sp = bi?.spreadPct;
      if (!Number.isFinite(sp) || sp > GRID.spMax || !(+u?.ask_price > 0)) continue;
      if (tickPct(+u.ask_price, bookTick(ob?.orderbook_units)) > TF.maxPct + 1e-9) { const nt = (this.gridTkNote ||= {}); if (now - (nt[m] || 0) >= 60 * 60e3) { nt[m] = now; this.log?.(`📦 박스 매매: ${this.names?.[m] || m.slice(4)} 호가 한 칸이 값의 ${TF.maxPct}%보다 커서 안 삼 (tick)`); } continue; } // 📐 v228.111 호가 단위 거르기 (다른 그리드 규칙은 그대로)
      const ask = +u.ask_price, pl = gridPlan(b, ask, rt, cap);
      if (pl.no) continue;
      const name = this.names?.[m] || m.slice(4);
      // 🛠 v228.106 그리드 지키기: 떨어지는 중·호가 넓음 → 실전이면 이번 1분은 미룸 · 그림자면 표시만 (⚙ 끔 → 예전 그대로)
      let gg = null; try { gg = ggCheck(this.cfg, { polls: this.polls, m, px: ask, sp }, now); } catch { gg = null; }
      if (gg?.live && gg.skip.length) { const nt = (this.ggNote ||= {}); if (now - (nt[m] || 0) >= 10 * 60e3) { nt[m] = now; this.log?.(`🛠 📦 박스 매매: ${name} 살 자리지만 ${gg.skip.map(k => GG_KO[k]).join('·')}이라 미뤄요 (다음 1분에 다시 봄)`); } try { ggCount(now); } catch { /* 셈만 */ } continue; }
      // 🛠 v228.106 호가 기록: 산 순간 호가 차이·1호가 벽(원)·쏠림 → 거래 측정(meas) + 🩺 매수 직후 진단 (sp0 손절 칸은 안 건드림)
      const dep = +u.bid_price > 0 && +u.ask_price > 0 ? [Math.round(+u.bid_price * (+u.bid_size || 0)), Math.round(+u.ask_price * (+u.ask_size || 0))] : null;
      const meas = { ...(gg ? gg.meas : {}), ...(dep ? { obd: dep } : {}), ...(Number.isFinite(bi?.imbalance) ? { obi: bi.imbalance } : {}) };
      const r = await this.codeBuy({ m, name, px: ask, spM: sp, meas, stopPct: pl.stopPct, targetPct: pl.tgtPct, sizeK: this.laneK?.('grid', GRID.sizeK) ?? GRID.sizeK, via: 'grid', tag: '📦', who: 'SIM',
        text: `📦 박스 매매: ${name} 6시간 상자 ${Math.round(b.lo).toLocaleString()}~${Math.round(b.hi).toLocaleString()}원 (폭 ${b.w}%) 아래쪽이라 작게 삽니다 → 위쪽 ${Math.round(pl.sell).toLocaleString()}원에서 팖`,
        thesis: `📦 박스 매매: 상자 ${b.lo}~${b.hi} (폭 ${b.w}% · 닿음 위 ${b.top} 아래 ${b.bot})`,
        extra: () => ({ grid: { lo: b.lo, hi: b.hi, sell: pl.sell, maxMin: GRID.maxMin } }) }, now);
      if (r?.pos) { const g = this.gridG(); g.n.buy++; this.gridSave(); const P = r.pos; import('./entrydip.js').then(E => E.edSprPut(P.id, P.openedAt, sp, { dep, e0: P.entry, eng: this })).catch(() => {}); return r.pos; }
      return null; // 한 번에 하나
    }
    this.gridSave();
    return null;
  },
  gridInfo(now = Date.now()) {
    const ts = gridTrades(this.cfg.mode);
    return { boxes: this.gridBoxes || {}, names: this.names, held: this.st.positions.filter(p => p.via === 'grid').length, day: gridDayPnl(ts, now), why: this.gridWhyNow || '', now };
  },
};
