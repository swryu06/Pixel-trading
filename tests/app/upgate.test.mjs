// 🚧 업비트 선행 문턱
import test from 'node:test';
import assert from 'node:assert/strict';
import { UpbitLead } from '../../app/js/upbit.js';
import { upGateCheck, noisePct, scoreUpGateOne, priceAt, upGateLog, upGateStats, logUpGate, reasonTag, UPGATE } from '../../app/js/upgate.js';
import { save } from '../../app/js/store.js';

const flat = (n, px = 1000, wig = 0.1) => Array.from({ length: n }, () => ({ open: px, high: px * (1 + wig / 100), low: px * (1 - wig / 100), close: px, volume: 1 }));
const good = { lead: { up1m: 0.8, bt1m: 0.1, gapPct: -0.6, usualGapPct: 0 }, fade: 0, sf: { ret30m: 0.3, m5: { rsi14: 55, atrPct: 0.4 } }, c1: flat(120), book: { spreadPct: 0.05, imbalance: 0.1 }, fake: null, rtPct: 0.2 };

test('문턱: 좋은 신호는 통과', () => {
  const g = upGateCheck(good);
  assert.equal(g.ok, true, g.why.join());
  assert.equal(g.info.gapLeft, 0.6);
  assert.equal(g.info.noise, 0);
});

test('문턱: 따라잡음 · 꺾임 · 과열 · 이미 오름 · 호가 · 매도벽 · 매도 체결이면 막음', () => {
  const cases = [
    [{ lead: { ...good.lead, gapPct: -0.25 } }, /따라잡음/],
    [{ fade: 0.4 }, /꺾임/],
    [{ sf: { ...good.sf, m5: { rsi14: 70, atrPct: 0.4 } } }, /RSI 70/],
    [{ sf: { ...good.sf, ret30m: 1.3 } }, /이미 \+1\.2%/],
    [{ book: { spreadPct: 0.4, imbalance: 0 } }, /호가 차이/],
    [{ book: { spreadPct: 0.05, imbalance: -0.6 } }, /매도벽/],
    [{ fake: { buyPct: 30 } }, /매도 쪽/],
  ];
  for (const [patch, re] of cases) {
    const g = upGateCheck({ ...good, ...patch });
    assert.equal(g.ok, false, String(re));
    assert.match(g.why.join(' '), re);
  }
  // 꺾임은 오른 폭에 비례: 0.8% 오름에 0.2% 꺾임은 괜찮음
  assert.equal(upGateCheck({ ...good, fade: 0.2 }).ok, true);
});

test('노이즈 손절: 20분 안에 손절선을 자주 건드리는 코인은 막음', () => {
  assert.equal(noisePct(flat(10), 0.6), null);
  // 2분마다 1% 아래 꼬리 → 거의 항상 손절선(−0.6%) 건드림
  const noisy = flat(120).map((k, i) => i % 2 ? { ...k, low: 989 } : k);
  assert.ok(noisePct(noisy, 0.6) >= 90);
  const g = upGateCheck({ ...good, c1: noisy });
  assert.equal(g.ok, false);
  assert.match(g.why.join(), /20분 안에 손절선/);
});

test('업비트 고점 대비 꺾임 계산', () => {
  const u = new UpbitLead(), t = Date.now() - 60e3;
  u.push(t, { 'KRW-A': 1000 }, { 'KRW-A': 1000 });
  u.push(t + 15e3, { 'KRW-A': 1010 }, { 'KRW-A': 1000 });
  u.push(t + 30e3, { 'KRW-A': 1005 }, { 'KRW-A': 1001 });
  assert.equal(u.fade('KRW-A', t + 30e3), 0.5);
  assert.equal(u.fade('KRW-B', t + 30e3), null);
});

test('채점: 정확히 30분 뒤 1분봉 종가로 (몇 시간 뒤에 채점해도 같은 값), 통과 vs 막힘·이유별 통계', () => {
  save('upGate', []);
  const now = Date.now(), t0 = now - 5 * 3600e3; // 5시간 전 신호를 이제 채점
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const bars = px => Array.from({ length: 20 }, (_, i) => ({ t: kst(t0 + (20 + i) * 60e3), close: i === 10 ? px : 50 })); // 30분 봉만 px
  logUpGate({ at: t0, m: 'KRW-A', px: 100, ok: true, tags: [] });
  logUpGate({ at: t0, m: 'KRW-B', px: 100, ok: false, tags: ['fade', 'rsi'] });
  logUpGate({ at: now - 17 * 3600e3, m: 'KRW-C', px: 100, ok: false, tags: ['caught'] });
  assert.equal(priceAt(bars(101), t0 + 30 * 60e3 + 20e3), 101);
  assert.equal(priceAt([], t0), null);
  assert.equal(scoreUpGateOne(t0, 'KRW-A', bars(101), now), true);
  assert.equal(scoreUpGateOne(t0, 'KRW-B', bars(99), now), true);
  assert.equal(scoreUpGateOne(now - 17 * 3600e3, 'KRW-C', [], now), false); // 16시간 넘게 못 하면 버림
  const L = upGateLog();
  assert.deepEqual(L.map(e => e.ret), [1, -1]);
  logUpGate({ at: now - 10 * 60e3, m: 'KRW-D', px: 100, ok: false, tags: ['caught'] });
  const s = upGateStats(upGateLog(), 0.2);
  assert.deepEqual([s.pass.n, s.pass.avg, s.block.n, s.block.avg, s.wait], [1, 1, 1, -1, 1]);
  assert.deepEqual(s.reasons.map(r => r.k).sort(), ['fade', 'rsi']);
  assert.equal(reasonTag('업비트가 고점에서 벌써 0.4% 꺾임'), 'fade');
});

test('엔진: 문턱에 막히면 회의 안 열고 시완이 이유를 말함, 끄면 그대로 회의', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  save('upGate', []);
  const bar = (px, low = px) => ({ candle_date_time_kst: '', opening_price: px, high_price: px, low_price: low, trade_price: px, candle_acc_trade_volume: 1, candle_acc_trade_price: px });
  e.api = {
    candles: async (m, unit, n) => Array.from({ length: n }, () => bar(1000)),
    orderbook: async () => [{ orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: 1, bid_size: 1 }] }],
    ticks: async () => [],
  };
  // 남은 차이 0.1% < 왕복 비용×1.5 → 막힘
  const ev = { kind: 'upbit', focus: [{ market: 'KRW-A', name: 'A', lead: { up1m: 0.8, bt1m: 0.3, gapPct: -0.1, usualGapPct: 0 } }] };
  assert.equal(await e.upbitGate(ev), false);
  assert.match(said.at(-1)[1], /🚧 A 업비트 신호, 문턱에서 막았어요: 빗썸이 거의 따라잡음/);
  assert.equal(said.at(-1)[0], 'SIM');
  assert.equal(upGateLog().at(-1).ok, false);
  const ok = { kind: 'upbit', focus: [{ market: 'KRW-A', name: 'A', lead: { up1m: 0.8, bt1m: 0, gapPct: -0.7, usualGapPct: 0 } }] };
  assert.equal(await e.upbitGate(ok), true);
  assert.ok(ok.focus[0].gate);
  e.cfg.upGate = false;
  assert.equal(await e.upbitGate(ev), true);
  // 시세를 못 받으면 막지 않음
  e.cfg.upGate = true; e.api.candles = async () => { throw new Error('down'); };
  assert.equal(await e.upbitGate(ev), true);
});

test('박스 돌파 문턱: 가격 차이·꺾임은 안 보고, 과열은 RSI 75부터 · 노이즈 손절·매도벽은 막음 · 통계는 종류별', () => {
  const b = { kind: 'breakout', sf: { ret30m: 2, m5: { rsi14: 72, atrPct: 0.4 } }, c1: flat(120), book: { spreadPct: 0.05, imbalance: 0 }, rtPct: 0.2 };
  assert.equal(upGateCheck(b).ok, true);
  assert.match(upGateCheck({ ...b, sf: { ret30m: 2, m5: { rsi14: 76, atrPct: 0.4 } } }).why.join(), /RSI 76/);
  assert.match(upGateCheck({ ...b, book: { spreadPct: 0.05, imbalance: -0.7 } }).why.join(), /매도벽/);
  save('upGate', [{ at: 1, kind: 'breakout', ok: false, ret: -1, tags: ['rsi'] }, { at: 1, ok: true, ret: 1, tags: [] }]);
  assert.equal(upGateStats(undefined, 0.2, 'breakout').block.n, 1);
  assert.equal(upGateStats(undefined, 0.2, 'upbit').pass.n, 1);
});

test('🔇 동전보다 못한 직원: 30건 넘게 적중 45% 미만이면 가중치 0, 회복하면 다시', async () => {
  const J = await import('../../app/js/journal.js');
  const mk = (hits, n) => Array.from({ length: n }, (_, i) => ({ src: 'NOVA', hit: i < hits, verdict: 'UP', ret: 0.1 }));
  assert.equal(J.agentStats(mk(12, 30)).NOVA.w, 0);
  assert.equal(J.agentStats(mk(12, 29)).NOVA.w > 0, true);
  assert.equal(J.agentStats(mk(15, 30)).NOVA.w > 0, true);
  // 성적표 적중(최근 60건)이 52%면, 최근 40건만 41%여도 빼지 않음 (화면 숫자와 같은 기준)
  const sixty = Array.from({ length: 60 }, (_, i) => ({ src: 'NOVA', hit: i < 15 || (i >= 20 && i < 36), verdict: 'UP', ret: 0.1 })); // 60건 중 31 = 52%, 최근 40건 중 16 = 40%
  const st = J.agentStats(sixty).NOVA;
  assert.equal(J.levels(sixty).NOVA.hit, 52);
  assert.equal(st.muteHit, 52);
  assert.ok(st.w > 0, 'not muted at 52%');
});
