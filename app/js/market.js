// 시장 스냅샷: 후보 코인 고르기 + 차트·수급·김프 수치 (AI 호출 없음)
import { binancePrices } from './bithumb.js';
import { normCandles, features, bookImbalance, kimchi, quickScore } from './ta.js';

export async function snapshot(api, cfg, log = () => {}) {
  const all = await api.markets();
  const krw = all.filter(m => m.market.startsWith('KRW-'));
  const names = Object.fromEntries(krw.map(m => [m.market, m.korean_name]));
  const warnList = await api.warnings().catch(() => []);
  const warned = new Set((warnList || []).map(w => w.market));

  const tickers = [];
  for (let i = 0; i < krw.length; i += 100) tickers.push(...await api.ticker(krw.slice(i, i + 100).map(m => m.market)));
  const byM = Object.fromEntries(tickers.map(t => [t.market, t]));

  // 거래대금 상위 30개 중 움직임 큰 것 + 즐겨찾기
  const liquid = tickers.filter(t => !warned.has(t.market)).sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h).slice(0, 30);
  const fav = cfg.favorites.map(s => `KRW-${s}`).filter(m => byM[m] && !warned.has(m));
  const pool = [...new Set([...fav, ...liquid.map(t => t.market)])];

  const usdt = byM['KRW-USDT'] ? +byM['KRW-USDT'].trade_price : null;
  const btc = byM['KRW-BTC'];
  const scored = [];
  for (const m of pool.slice(0, 16)) {
    try {
      const c15 = normCandles(await api.candles(m, 15, 200));
      const c60 = normCandles(await api.candles(m, 60, 120));
      if (c15.length < 60 || c60.length < 50) continue;
      const f = features(c15, c60);
      scored.push({ market: m, name: names[m] || m, f, q: quickScore(f), fav: fav.includes(m) });
    } catch (e) { log(`${m} 차트 실패: ${e.message}`); }
  }
  scored.sort((a, b) => (b.q + (b.fav ? 0.3 : 0)) - (a.q + (a.fav ? 0.3 : 0)));
  const picks = scored.slice(0, cfg.candidates);

  const syms = ['BTC', 'ETH', ...picks.map(p => p.market.slice(4))];
  const [books, global] = await Promise.all([
    api.orderbook(picks.map(p => p.market)).catch(() => []),
    binancePrices(syms),
  ]);
  for (const p of picks) {
    const t = byM[p.market]; const sym = p.market.slice(4);
    p.ticker = { price: +t.trade_price, chg24h: +(t.signed_change_rate * 100).toFixed(2), value24hKRW: Math.round(t.acc_trade_price_24h) };
    p.book = bookImbalance((books || []).find(b => b.market === p.market));
    p.global = global[sym] || null;
    p.kimchi = p.global ? kimchi(p.ticker.price, usdt, p.global.price) : null;
  }
  const breadthUp = tickers.filter(t => t.signed_change_rate > 0).length / (tickers.length || 1);
  return {
    at: new Date().toISOString(),
    picks, names,
    market: {
      btcKRW: btc ? +btc.trade_price : null, btcChg24h: btc ? +(btc.signed_change_rate * 100).toFixed(2) : null,
      btcGlobal: global.BTC || null, ethGlobal: global.ETH || null,
      btcKimchi: btc && global.BTC ? kimchi(+btc.trade_price, usdt, global.BTC.price) : null,
      usdtKRW: usdt, breadthUpPct: +(breadthUp * 100).toFixed(1), warnedCount: warned.size,
    },
  };
}
