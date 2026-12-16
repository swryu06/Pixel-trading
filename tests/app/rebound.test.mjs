import test from 'node:test';
import assert from 'node:assert/strict';
import { indicators, signalAt, tradeFrom, backtestCoin, summarize, entryAllowed, history, RULES } from '../../app/js/rebound.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const cfg = DEFAULT_SETTINGS;
// 2026-12-12(토) 08:30 KST 부터 15분봉
function bars(closes, start = '2026-12-12T08:30:00') {
  const t0 = Date.parse(start + 'Z');
  return closes.map((c, i) => { const o = i ? closes[i - 1] : c; return { t: new Date(t0 + i * 900e3).toISOString().slice(0, 19), open: o, high: Math.max(o, c) * 1.001, low: Math.min(o, c) * 0.999, close: c, value: 100 }; });
}

test('근무 시간 판정 (주말 08:30~21:00, 진입 금지 60분)', () => {
  assert.equal(entryAllowed(cfg.schedule, '2026-12-12T09:00:00').ok, true);
  assert.equal(entryAllowed(cfg.schedule, '2026-12-12T20:15:00').ok, false); // 반납 45분 전
  assert.equal(entryAllowed(cfg.schedule, '2026-12-14T10:00:00').ok, false); // 월요일 낮
  assert.equal(entryAllowed(cfg.schedule, '2026-12-14T18:30:00').ok, true);
});

test('급락 뒤 반등 양봉 + 거래량이면 신호, 아니면 없음', () => {
  const cl = [...Array(40).fill(100), ...Array.from({ length: 10 }, (_, i) => 100 - (i + 1) * 0.8), 92.6];
  const c = bars(cl); c[c.length - 1].value = 400; c[c.length - 1].low = 91.5;
  const ind = indicators(c);
  assert.ok(ind.rsi[c.length - 2] < 30);
  assert.equal(signalAt(c, ind, c.length - 1), true);
  c[c.length - 1].value = 100;
  assert.equal(signalAt(c, ind, c.length - 1), false); // 거래량 부족
});

test('손절이 목표보다 먼저 (같은 봉이면 보수적으로 손절), 수수료 차감', () => {
  const c = bars([...Array(30).fill(100), 100, 100, 100]);
  const ind = indicators(c); ind.atr[30] = 1; // ATR 1% → 손절 1.2%, 목표 1.8%
  c[31].open = 100; c[31].high = 103; c[31].low = 98; // 같은 봉에서 둘 다 닿음
  const t = tradeFrom(c, ind, 30, cfg, null);
  assert.equal(t.why, 'stop');
  assert.ok(Math.abs(t.pct - (-1.2 - 0.18)) < 1e-6);
  c[31].low = 99.5;
  assert.equal(tradeFrom(c, ind, 30, cfg, null).why, 'target');
});

test('요약: 표본 부족 / 앞뒤 절반 모두 플러스여야 가능성 있음', () => {
  const T = (pct, d) => ({ t: `2026-12-${String(d).padStart(2, '0')}T10:00:00`, pct, why: 'target' });
  assert.equal(summarize([T(1, 1)], []).verdict, 'few');
  const good = Array.from({ length: 20 }, (_, i) => T(i % 3 ? 1 : -0.5, i + 1));
  assert.equal(summarize(good, [0, -0.1]).verdict, 'promising');
  const bad = Array.from({ length: 20 }, (_, i) => T(i < 10 ? 2 : -1, i + 1));
  assert.equal(summarize(bad, [0]).verdict, 'no');
  assert.ok(RULES.rsiMax === 30);
});

test('무작위 걸음에서는 반등 전략이 이기지 못함 (과최적화 아님 확인)', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all = [], base = [];
  for (let k = 0; k < 20; k++) {
    let p = 100; const c = [];
    for (let i = 0; i < 1000; i++) { const o = p; p *= Math.exp((rnd() - 0.5) * 0.012); c.push({ t: `2026-12-01T00:00:${String(i).padStart(4, '0')}`, open: o, high: Math.max(o, p) * (1 + rnd() * 0.003), low: Math.min(o, p) * (1 - rnd() * 0.003), close: p, value: 100 * (0.5 + rnd() * 2) }); }
    const r = backtestCoin(c, cfg, null); all.push(...r.trades); base.push(...r.base);
  }
  const s = summarize(all, base);
  assert.ok(s.avgPct < 0.15, `avg ${s.avgPct}`);
});

test('과거 봉 이어 받기: to 로 넘기고 중복 제거', async () => {
  const calls = [];
  const mk = (i) => ({ candle_date_time_kst: `2026-12-10T${String(i).padStart(2, '0')}:00:00`, candle_date_time_utc: `2026-12-10T${String(i).padStart(2, '0')}:00:00`, opening_price: 1, high_price: 1, low_price: 1, trade_price: 1, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 });
  const api = { _do: async (m, p, { params }) => { calls.push(params.to); return params.to ? [mk(5), mk(4)] : [mk(7), mk(6), mk(5)]; } };
  const c = await history(api, 'KRW-BTC', 3, async () => {});
  assert.deepEqual(c.map(x => x.t.slice(11, 13)), ['04', '05', '06', '07']);
  assert.equal(calls[1], '2026-12-10 05:00:00');
});

test('반등 테스트: 시세는 100개씩 나눠 요청 (414 방지)', async () => {
  const { runReboundTest } = await import('../../app/js/rebound.js');
  const sizes = [];
  const mk = Array.from({ length: 250 }, (_, i) => ({ market: 'KRW-C' + i, korean_name: 'c' + i }));
  const api = { markets: async () => mk, ticker: async ms => { sizes.push(ms.length); return ms.map((m, i) => ({ market: m, acc_trade_price_24h: i })); }, _do: async () => [] };
  const r = await runReboundTest(api, DEFAULT_SETTINGS, { coins: 2, pages: 1 });
  assert.deepEqual(sizes, [100, 100, 50]); assert.equal(r.coins, 2);
});
