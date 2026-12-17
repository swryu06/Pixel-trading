// 시장 스냅샷: 후보 코인 고르기 + 차트·수급·김프 수치 (AI 호출 없음)
import { binancePrices, binanceDerivs } from './bithumb.js';
import { normCandles, features, bookImbalance, kimchi, quickScore } from './ta.js';
import { riskOf, relativeOf } from '../vendor/upstream.mjs';
import { simCoin } from './sim.js';

// 일봉 → TradingAgents riskOf/relativeOf 입력 (코인은 1년 365일)
const daily = cs => ({ dates: cs.map(k => k.candle_date_time_kst.slice(0, 10)), values: cs.map(k => +k.trade_price), perYear: 365 });
const slimRisk = x => 'error' in x ? { error: x.error } : {
  volatility_pct: x.volatility_pct, volatility_20d_pct: x.volatility_20d_pct, var_95_1d_pct: x.var_95_1d_pct,
  shortfall_95_1d_pct: x.shortfall_95_1d_pct, max_drawdown: x.max_drawdown, worst_day: x.worst_day, best_day: x.best_day,
  windows: x.windows, sharpe: x.sharpe, notes: x.notes,
};
const slimRel = x => 'error' in x ? { error: x.error } : { beta: x.beta, correlation: x.correlation, excess: x.excess, notes: x.notes };

// 스테이블코인: 달러에 묶여 환율만큼만 움직여서 단타 대상이 아님 (수수료만 나감)
export const STABLE = new Set(['USDT', 'USDC', 'USDS', 'USDE', 'USD1', 'USDP', 'DAI', 'TUSD', 'FDUSD', 'PYUSD', 'BUSD', 'RLUSD', 'USDD', 'GUSD', 'EURC']);
export const SCAN_MAX = 50;
// 후보 풀 넓이와 최소 유동성: 거래대금 상위 SCAN_TOP개 + 상위 MOVER_TOP개 중 상승률 상위 MOVER_N개.
// 하루 거래대금이 MIN_VALUE_KRW 미만이거나 1호가 차이가 MAX_SPREAD_PCT 초과면 뺌 (작은 코인은 사자마자 손해로 시작)
export const SCAN_TOP = 50, MOVER_TOP = 100, MOVER_N = 15, MIN_VALUE_KRW = 5e8, MAX_SPREAD_PCT = 0.15;
export function spreadPct(ob) {
  const u = ob?.orderbook_units?.[0];
  return u && u.bid_price > 0 ? (u.ask_price - u.bid_price) / u.bid_price * 100 : null;
}
// tradable: 경고·스테이블 뺀 티커(거래대금 내림차순), spreads: {market: %} (못 받은 코인은 검사 생략)
export function buildPool(tradable, fav, spreads, cfg) {
  const ok = t => +t.acc_trade_price_24h >= MIN_VALUE_KRW && !(spreads[t.market] > MAX_SPREAD_PCT);
  const liquid = tradable.slice(0, SCAN_TOP).filter(ok);
  const movers = tradable.slice(0, MOVER_TOP).filter(t => +t.signed_change_rate > 0 && ok(t)).sort((a, b) => b.signed_change_rate - a.signed_change_rate).slice(0, MOVER_N);
  const dropped = tradable.slice(0, MOVER_TOP).filter(t => !ok(t)).length;
  const pool = cfg.coinMode === 'only' ? fav : [...new Set([...fav, ...movers.map(t => t.market), ...liquid.map(t => t.market)])];
  return { pool: pool.slice(0, SCAN_MAX), dropped };
}
export const MIN_PICKS = 3;
// 팀 눈높이 사전 검사 (AI 0원): SIM은 통과해도 팀이 늘 거절하는 모양(1시간 하락 추세, 과열, 롱 과열, 비트코인 급락장)은
// 회의 전에 걸러서 "열린 회의는 대부분 매수로" 이어지게 합니다.
export function teamCheck(f, deriv, btcChg24h, cfg = {}) {
  const why = [];
  if (f.rsi14 > 75) why.push(`과열 (RSI ${f.rsi14})`);
  if (f.ret1h > 8) why.push(`1시간 +${f.ret1h}% 급등 직후`);
  if (f.vsVwapPct > 4) why.push(`평균 거래가(VWAP)보다 ${f.vsVwapPct}% 높음`);
  let score = quickScore(f);
  const notes = [];
  if (deriv?.fundingPct > 0.05) { score -= 1; notes.push(`선물 롱 과열(펀딩 ${deriv.fundingPct}%)`); }
  const weakBtc = Number.isFinite(btcChg24h) && btcChg24h <= -3;
  const need = (cfg.teamMin ?? 0.5) + (weakBtc ? 1 : 0);
  score = +score.toFixed(2);
  if (!why.length && score < need) why.push(`차트 점수 ${score} < ${need}` + [f.trend1h === 'down' && '1시간 하락 추세', weakBtc && `비트코인 24시간 ${btcChg24h}%`, ...notes].filter(Boolean).map(x => ` · ${x}`).join(''));
  return { ok: !why.length, score, need, why: why.join(', ') };
}
// 아깝게 탈락: 기대 수익이 거의 0 이상(-0.05% 이상)이고 승률이 기준보다 5%p 이내로 모자란 코인
export const nearMiss = (sim, minWin = 50) => !sim.pass && !!sim.mc && sim.mc.ev >= -0.05 && sim.mc.pWin >= minWin - 5;
export const isStable = m => STABLE.has(String(m).replace(/^KRW-/, ''));

export async function snapshot(api, cfg, log = () => {}, { minutesLeft = 240 } = {}) {
  const all = await api.markets();
  const krw = all.filter(m => m.market.startsWith('KRW-'));
  const names = Object.fromEntries(krw.map(m => [m.market, m.korean_name]));
  const warnList = await api.warnings().catch(() => []);
  const warned = new Set((warnList || []).map(w => w.market));

  const tickers = [];
  for (let i = 0; i < krw.length; i += 100) tickers.push(...await api.ticker(krw.slice(i, i + 100).map(m => m.market)));
  const byM = Object.fromEntries(tickers.map(t => [t.market, t]));

  // 후보 풀: 고른 코인 + 오늘 오르는 코인 + 거래대금 상위 코인 (거래대금·호가 차이 최소 기준 통과만). 최대 SCAN_MAX개를 SIM으로 봄
  const tradable = tickers.filter(t => !warned.has(t.market) && !isStable(t.market)).sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h);
  const fav = cfg.favorites.map(s => `KRW-${s}`).filter(m => byM[m] && !warned.has(m) && !isStable(m));
  if (cfg.favorites.some(s => STABLE.has(s))) log('고른 코인 중 스테이블코인(USDT 등)은 단타 의미가 없어 뺐습니다.');
  const spreads = {};
  if (cfg.coinMode !== 'only') {
    const top = tradable.slice(0, MOVER_TOP).map(t => t.market);
    for (let i = 0; i < top.length; i += 30) {
      const obs = await api.orderbook(top.slice(i, i + 30)).catch(() => []);
      for (const ob of obs || []) { const sp = spreadPct(ob); if (sp != null) spreads[ob.market] = sp; }
    }
  }
  const { pool, dropped } = buildPool(tradable, fav, spreads, cfg);
  if (dropped) log(`거래대금이 적거나 호가 차이가 큰 코인 ${dropped}개는 후보에서 뺐습니다.`);
  if (!pool.length) log('고른 코인이 없거나 빗썸에서 거래할 수 없습니다. 설정에서 코인을 골라 주세요.');

  const usdt = byM['KRW-USDT'] ? +byM['KRW-USDT'].trade_price : null;
  const btc = byM['KRW-BTC'];
  const scored = [];
  for (const m of pool) {
    try {
      const c15 = normCandles(await api.candles(m, 15, 200));
      const c60 = normCandles(await api.candles(m, 60, 120));
      if (c15.length < 60 || c60.length < 50) continue;
      const f = features(c15, c60);
      scored.push({ market: m, name: names[m] || m, f, q: quickScore(f), fav: fav.includes(m), sim: { ...simCoin(c15, f, cfg, minutesLeft, c60), price: f.price, atr: f.atrPct } });
    } catch (e) { log(`${m} 차트 실패: ${e.message}`); }
  }
  scored.sort((a, b) => (b.q + (b.fav ? 0.3 : 0)) - (a.q + (a.fav ? 0.3 : 0)));
  // SIM 관문: 시뮬에서 승산 있는 코인만 회의에 올림 (순서는 차트 점수 순 그대로. 기대 수익 0.0x% 차이는 시뮬 오차라 순위에 안 씀)
  const gate = cfg.simGate !== false;
  // 팀 눈높이 검사: SIM 통과 코인 중 팀이 늘 거절하는 모양은 미리 탈락
  if (gate && cfg.teamCheck !== false) {
    const ok = scored.filter(s => s.sim.pass);
    const dv = ok.length ? await binanceDerivs(ok.map(s => s.market.slice(4))).catch(() => ({})) : {};
    const btcChg = btc ? +btc.signed_change_rate * 100 : NaN;
    for (const s of ok) {
      const t = teamCheck(s.f, dv[s.market.slice(4)], btcChg, cfg);
      s.sim.team = { score: t.score, need: t.need };
      if (!t.ok) { s.sim.pass = false; s.sim.teamFail = true; s.sim.why = `팀 기준 미달: ${t.why}`; }
    }
  }
  const passed = scored.filter(s => s.sim.pass);
  // (설정에서 켰을 때만) 통과가 3개보다 적으면 아깝게 탈락한 코인(기대 수익 높은 순)으로 3개까지 채움. 최종 매수는 AI 팀·확신도 기준이 그대로 거름
  const want = Math.max(cfg.candidates, MIN_PICKS);
  const near = cfg.nearFill && passed.length < want ? scored.filter(s => nearMiss(s.sim, cfg.simMinWin ?? 50)).sort((a, b) => b.sim.mc.ev - a.sim.mc.ev).slice(0, want - Math.min(passed.length, cfg.candidates)) : [];
  near.forEach(s => { s.sim.near = true; });
  const simList = scored.map(s => ({ market: s.market, name: s.name, ...s.sim })).sort((a, b) => (b.mc?.ev ?? -99) - (a.mc?.ev ?? -99));
  const picks = gate ? [...passed.slice(0, cfg.candidates), ...near] : scored.slice(0, cfg.candidates);
  if (!picks.length) return { at: new Date().toISOString(), picks, names, sim: simList, gate, market: {} };

  const syms = ['BTC', 'ETH', ...picks.map(p => p.market.slice(4))];
  const [books, global, derivs] = await Promise.all([
    api.orderbook(picks.map(p => p.market)).catch(() => []),
    binancePrices(syms),
    binanceDerivs(syms).catch(() => ({})),
  ]);
  // TradingAgents 리스크 계산: 각 후보의 일봉 위험 지표와 비트코인 대비 베타
  const btcDays = await api.candles('KRW-BTC', 'day', 200).catch(() => []);
  for (const p of picks) {
    try {
      const d = p.market === 'KRW-BTC' ? btcDays : await api.candles(p.market, 'day', 200);
      p.risk = slimRisk(riskOf({ label: p.market, ...daily(d) }));
      p.vsBTC = p.market === 'KRW-BTC' || !btcDays.length ? null : slimRel(relativeOf({ label: p.market, ...daily(d) }, { label: 'KRW-BTC', ...daily(btcDays) }));
    } catch (e) { p.risk = { error: e.message }; }
  }
  for (const p of picks) {
    const t = byM[p.market]; const sym = p.market.slice(4);
    p.ticker = { price: +t.trade_price, chg24h: +(t.signed_change_rate * 100).toFixed(2), value24hKRW: Math.round(t.acc_trade_price_24h) };
    p.book = bookImbalance((books || []).find(b => b.market === p.market));
    p.global = global[sym] || null;
    p.deriv = derivs[sym] || null;
    p.kimchi = p.global ? kimchi(p.ticker.price, usdt, p.global.price) : null;
  }
  const breadthUp = tickers.filter(t => t.signed_change_rate > 0).length / (tickers.length || 1);
  return {
    at: new Date().toISOString(),
    picks, names, sim: simList, gate,
    market: {
      btcKRW: btc ? +btc.trade_price : null, btcChg24h: btc ? +(btc.signed_change_rate * 100).toFixed(2) : null,
      btcGlobal: global.BTC || null, btcDeriv: derivs.BTC || null, ethGlobal: global.ETH || null,
      btcKimchi: btc && global.BTC ? kimchi(+btc.trade_price, usdt, global.BTC.price) : null,
      usdtKRW: usdt, breadthUpPct: +(breadthUp * 100).toFixed(1), warnedCount: warned.size,
    },
  };
}
