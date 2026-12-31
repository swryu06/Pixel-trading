import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BinanceLead, toKRW, bnPrices, bnSymbols, _resetBinance } from '../../app/js/binance.js';
import { upGateCheck } from '../../app/js/upgate.js';

const feed = (l, coinUsd, coinKrw, t) => l.push(t, toKRW({ 'KRW-A': coinUsd, 'KRW-BTC': 70000 }, 1e8), { 'KRW-A': coinKrw, 'KRW-BTC': 1e8 });

test('🌏 바이낸스 선행: 바이낸스가 1분 새 먼저 오르고 빗썸이 아직이면 신호 (BTC 환산이라 환율·김프 빠짐)', () => {
  const l = new BinanceLead(); let t = 0;
  for (let i = 0; i < 8; i++) { feed(l, 1, 1430, t); t += 15e3; }
  feed(l, 1.01, 1431, t);
  const [x] = l.leads(t);
  assert.equal(x.market, 'KRW-A'); assert.equal(x.up1m, 1); assert.equal(x.bt1m, 0.07);
  assert.ok(x.usualGapPct - x.gapPct >= 0.3);
  // 빗썸도 같이 올랐으면 신호 없음
  const l2 = new BinanceLead(); t = 0;
  for (let i = 0; i < 8; i++) { feed(l2, 1, 1430, t); t += 15e3; }
  feed(l2, 1.01, 1444, t);
  assert.deepEqual(l2.leads(t), []);
});

test('🌏 이름만 같은 다른 코인(평소 차이 ±8% 밖)은 뺌 · 보유 코인은 바이낸스가 먼저 빠지면 drop', () => {
  const l = new BinanceLead(); let t = 0;
  for (let i = 0; i < 8; i++) { feed(l, 1, 2000, t); t += 15e3; } // 평소 차이 +40%: 다른 코인
  feed(l, 1.02, 2000, t);
  assert.deepEqual(l.leads(t), []);
  const d = new BinanceLead(); t = 0;
  for (let i = 0; i < 8; i++) { feed(d, 1, 1430, t); t += 15e3; }
  feed(d, 0.99, 1430, t);
  assert.equal(d.drop('KRW-A', t).up1m, -1);
});

test('🌏 시세 받기: 필요한 코인만 한 번에 (USDT 마켓), 실패하면 잠시 쉼', async () => {
  _resetBinance();
  const urls = [];
  const ok = async u => { urls.push(u); return { ok: true, json: async () => u.includes('symbols=') ? [{ symbol: 'BTCUSDT', price: '70000' }, { symbol: 'AUSDT', price: '1.5' }] : [{ symbol: 'BTCUSDT', price: '1' }, { symbol: 'ETHBTC', price: '1' }, { symbol: 'AUSDT', price: '1' }] }; };
  assert.deepEqual([...await bnSymbols({ fetchImpl: ok })], ['BTC', 'A']);
  assert.deepEqual(await bnPrices(['KRW-BTC', 'KRW-A'], { fetchImpl: ok }), { 'KRW-BTC': 70000, 'KRW-A': 1.5 });
  assert.match(decodeURIComponent(urls.at(-1)), /symbols=\["BTCUSDT","AUSDT"\]/);
  const bad = async () => ({ ok: false, status: 400 });
  await assert.rejects(bnPrices(['KRW-X'], { fetchImpl: bad, now: 1 }));
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ok, now: 2 }), /잠시 쉼/);
  _resetBinance();
});

test('🌏 시완 문턱 문구: 바이낸스 신호면 "바이낸스가 고점에서 꺾임"', () => {
  const g = upGateCheck({ lead: { up1m: 1, bt1m: 0, gapPct: -1, usualGapPct: 0 }, fade: 0.8, kind: 'binance', rtPct: 0.18 });
  assert.ok(g.why.some(w => /바이낸스가 고점에서/.test(w)));
});

test('🌏 엔진: 15초 시세 → 바이낸스가 먼저 오르면 앞당긴 회의 신호 (보유 코인·같은 코인 30분은 제외)', async () => {
  _resetBinance();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.st.watch = { coins: [{ m: 'KRW-A' }] }; e.st.positions = []; e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: '2026-12-19', min: 600 } }); e.block = () => '';
  let usdA = 1, krwA = 1430;
  globalThis.fetch = async u => ({ ok: true, json: async () => u.includes('symbols=') ? [{ symbol: 'BTCUSDT', price: '70000' }, { symbol: 'AUSDT', price: String(usdA) }] : [{ symbol: 'BTCUSDT' }, { symbol: 'AUSDT' }] });
  e.api = { ticker: async ms => ms.map(m => ({ market: m, trade_price: m === 'KRW-BTC' ? 1e8 : krwA })) };
  let t = Date.now();
  for (let i = 0; i < 8; i++) { await e.binancePoll(t); t += 15e3; }
  usdA = 1.01; krwA = 1431;
  await e.binancePoll(t);
  const ev = e.binanceEarly(t);
  assert.equal(ev.kind, 'binance'); assert.equal(ev.focus[0].market, 'KRW-A'); assert.match(ev.text, /바이낸스가 1분 새 \+1% 먼저/);
  assert.equal(e.binanceEarly(t + 6 * 60e3), null, '같은 코인은 30분에 한 번');
  assert.ok(e.binanceInfo('KRW-A', t).binance1mPct === 1);
  _resetBinance();
});

test('🌏 끊김(abort)은 조용히 다음에 다시, 3번 연속이면 쉼 (v170: 30초부터)', async () => {
  _resetBinance();
  const ab = async () => { const e = new Error('Fetch is aborted'); e.name = 'AbortError'; throw e; };
  const ok = async () => ({ ok: true, json: async () => [{ symbol: 'AUSDT', price: '1' }] });
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ab, now: 1 }), e => e.quiet && /잠깐 끊김/.test(e.message));
  assert.deepEqual(await bnPrices(['KRW-A'], { fetchImpl: ok, now: 2 }), { 'KRW-A': 1 }); // 쉼 없이 바로 다시
  for (const n of [3, 4]) await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ab, now: n }), e => e.quiet);
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ab, now: 5 }), e => !e.quiet && /3번 연속 끊김/.test(e.message));
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ok, now: 6 }), /잠시 쉼/);
  _resetBinance();
});
