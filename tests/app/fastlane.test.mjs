// ⚡ 빠른 돌파 그림자 매수 → 확인되면 작게 바로 매수 (v163): 감지 문턱·늦음 · 쿨다운·15초에 하나 · 막힌 코인 · 그림자 채점(실제 비용)
//  · 켜기 시험(묶음·12시간 칸·앞뒤·96시간 확인)·유지·아무 이득 없는 세계에서 잘못 켜짐 ≤ 5% · 실제 매수 막기(직접 주문·보유 한도·빠른 보유 1개·하루 6번·같은 코인)
//  · ⚙ 끄면 예전 그대로 (요청·기록 없음)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { roundTripPct, sizePlan } from '../../app/js/risk.js';
import { simTrade } from '../../app/js/backtest.js';
import { nowBars } from '../../app/js/entry.js';
import { normCandles } from '../../app/js/ta.js';
import { FAST, fastCands, fastPlan, fastLog, logFast, scoreFast, fastLink, fastEps, fastTest, fastHold, fastStep, fastGate, fastStats, blockNW, onTOf } from '../../app/js/fastlane.js';
import { fastSize } from '../../app/js/engine-fast.js';

const A = 'KRW-AAA', B = 'KRW-BBB', C = 'KRW-CCC';
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { for (const k of ['fastLog', 'fastSt', 'entryOff', 'journal', 'autRules', 'sprGate', 'upGate']) S.save(k, k === 'fastLog' || k === 'journal' || k === 'upGate' ? [] : {}); };
// 1분 전체 시세 기록 (n분, 마지막이 last). coins: { m: { px: k분 전 가격, rate: k분 전에 끝난 1분 거래대금 } }
function polls(last, coins, n = 66) {
  const h = [], acc = {};
  for (let k = n - 1; k >= 0; k--) {
    const px = {}, ac = {};
    for (const [m, c] of Object.entries(coins)) { acc[m] = (acc[m] || 0) + (k === n - 1 ? 0 : c.rate(k)); ac[m] = acc[m]; const p = c.px(k); if (p != null) px[m] = p; }
    h.push({ at: last - k * 60e3, acc: ac, px });
  }
  return h;
}
// 박스 최고 1000 (흔들림 0.3%) · 지금 now · 평소 1분 base원 · 최근 2분 1분 hot원
const coin = ({ now = 1003, base = 1e6, hot = 8e6, spike = null, hole = 0 } = {}) => ({ px: k => (k === 0 ? now : k === spike ? 1003 : hole && k % hole === 0 && k > 3 ? null : k % 7 ? 997 : 1000), rate: k => (k <= 1 ? hot : base) });
const flat = p => ({ px: () => p, rate: () => 1e6 });

test('⚡ 감지: 박스(지난 3분 뺀 60분) 위 +0.1~0.6% · 최근 2분 거래대금 ×3↑ · 500만 원↑ · 늦거나 이르거나 얇으면 아님', () => {
  const now = 1.8e12, cs = h => fastCands(h, now).map(c => c.m);
  const r = fastCands(polls(now, { [A]: coin() }), now);
  assert.equal(r.length, 1);
  assert.deepEqual({ ...r[0] }, { m: A, px: 1003, hi: 1000, up: 0.3, v2: 16e6, valX: 8 });
  assert.deepEqual(cs(polls(now, { [A]: coin({ now: 1000.5 }) })), [], '+0.05%: 아직 안 넘음');
  assert.deepEqual(cs(polls(now, { [A]: coin({ now: 1007 }) })), [], '+0.7%: 늦음 (0.6% 넘음)');
  assert.deepEqual(cs(polls(now, { [A]: coin({ now: 1006 }) })), [A], '+0.6% 까지는 됨');
  assert.deepEqual(cs(polls(now, { [A]: coin({ base: 3e6 }) })), [], '거래대금 2.7배 < 3배');
  assert.deepEqual(cs(polls(now, { [A]: coin({ base: 2.5e6 }) })), [A], '3.2배');
  assert.deepEqual(cs(polls(now, { [A]: coin({ base: 1e5, hot: 1e6 }) })), [], '10배여도 2분 200만 원 < 500만 원 (얇은 코인)');
  assert.deepEqual(cs(polls(now, { [A]: coin({ spike: 2 }) })), [A], '지난 3분 안 고점은 박스에서 뺌');
  assert.deepEqual(cs(polls(now, { [A]: coin({ spike: 10 }) })), [], '박스 안에서 이미 1003 → 돌파 아님');
  assert.deepEqual(cs(polls(now, { [A]: coin({ hole: 3 }) })), [], '박스 가격이 20% 넘게 빠진 코인은 안 봄');
  assert.deepEqual(fastCands(polls(now, { [A]: coin() }), now + 100e3), [], '1분 시세가 90초 넘게 낡으면 안 봄');
  assert.deepEqual(cs(polls(now, { [A]: coin() }, 40)), [], '기록 45분 미만');
  // 15초 빗썸 가격이 더 새로우면 그 값으로
  assert.deepEqual(cs(polls(now, { [A]: coin({ now: 1000 }) })), []);
  assert.deepEqual(fastCands(polls(now, { [A]: coin({ now: 1000 }) }), now, m => (m === A ? 1003 : null)).map(c => [c.m, c.px]), [[A, 1003]]);
  // 거래대금 배수 큰 순
  assert.deepEqual(cs(polls(now, { [A]: coin({ base: 2e6 }), [B]: coin() })), [B, A]);
});

test('⚡ 미리 정한 계획: 손절 = 박스 위 거리 + 0.35% (0.5~1.2) · 목표 = 손절 ×1.7 (스캘핑 한도 그대로)', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  assert.deepEqual(fastPlan(1003, 1000, cfg), { stopPct: 0.65, targetPct: 1.1 });
  assert.deepEqual(fastPlan(1001, 1000, cfg), { stopPct: 0.5, targetPct: 0.85 });
  assert.deepEqual(fastPlan(1010, 1000, cfg), { stopPct: 1.2, targetPct: 2.04 });
});

// ── 엔진: 15초 감시
const ob = (m, bid, sp) => ({ market: m, orderbook_units: [{ ask_price: +(bid * (1 + sp / 100)).toFixed(6), bid_price: bid, ask_size: 5, bid_size: 5 }] });
const ticksOf = (now, buyPct) => many(10, i => ({ timestamp: now - 5e3 - i * 4e3, trade_price: 1003, trade_volume: 10, ask_bid: i < buyPct / 10 ? 'BID' : 'ASK' }));
async function engine(now) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, breadth: false, feePct: 0.04, slippagePct: 0.05, relayIP: '', capitalKRW: 1e6, maxOpen: 30, maxTradesPerDay: 100, dailyLossPct: 3, sprSkip: true, autopsy: true, re60: true, entryAuto: true, exitPick: false });
  delete e.cfg.fastLane; // 기본값
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.upBlock = {};
  delete e.st.auto; // 🤖 오토 모드 시험이 저장한 상태가 다음 시험에 남지 않게
  Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 1e6, aiKRW: 0 }); delete e.st.day.fast;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  const calls = { ob: [], ticks: [], candles: [], ticker: [] };
  e.sp = {}; e.buy = {};
  e.api = {
    orderbook: async ms => { ms = [].concat(ms); calls.ob.push(ms.join()); return ms.map(m => ob(m, 1003, e.sp[m] ?? 0.1)); },
    ticks: async m => { calls.ticks.push(m); if (e.buy[m] === 'fail') throw new Error('x'); return ticksOf(now, e.buy[m] ?? 80); },
    candles: async m => { calls.candles.push(m); return e.raw?.[m] || []; },
    ticker: async ms => { ms = [].concat(ms); calls.ticker.push(ms.join()); return ms.map(m => ({ market: m, trade_price: 1003 })); },
  };
  e.polls = polls(now, { [A]: coin(), [B]: coin({ base: 2e6 }), 'KRW-BTC': flat(1e8) });
  return { e, said, logs, calls };
}

test('⚡ 감시: 15초에 한 번 · 후보 하나만 확인(호가 1 + 체결 1) · 그림자 기록 칸 · 같은 코인 30분 쉼', async () => {
  reset();
  const now = Date.now(), { e, calls, logs } = await engine(now);
  const r = await e.fastTick(now);
  assert.deepEqual(calls.ob, [A]); assert.deepEqual(calls.ticks, [A], '배수 큰 A 하나만 확인');
  assert.equal(r.ghost.m, A); assert.equal(r.buy, undefined, '그림자만 (아직 안 켜짐)');
  const g = fastLog()[0];
  assert.deepEqual(Object.keys(g).sort(), ['at', 'btc', 'buy', 'hi', 'm', 'px', 'sp', 'stopPct', 'targetPct', 'valX'].sort());
  assert.equal(g.px, ob(A, 1003, 0.1).orderbook_units[0].ask_price, '매도호가로 산 값');
  assert.equal(g.hi, 1000); assert.equal(g.valX, 8); assert.equal(g.buy, 80); assert.equal(g.sp, 0.1); assert.equal(g.btc, 0);
  assert.deepEqual({ stopPct: g.stopPct, targetPct: g.targetPct }, fastPlan(g.px, 1000, e.cfg));
  assert.ok(logs.some(t => /⚡ AAA 박스 돌파 \+0\.3% · 거래대금 8배/.test(t)));
  assert.equal(await e.fastTick(now + 5e3), null, '15초 안: 안 봄'); assert.equal(calls.ob.length, 1);
  await e.fastTick(now + 16e3);
  assert.deepEqual(calls.ob, [A, B], 'A 는 30분 쉼 → 다음 후보 B'); assert.equal(fastLog().length, 2);
  await e.fastTick(now + 32e3);
  assert.equal(calls.ob.length, 2, '둘 다 쉼: 요청 0'); assert.equal(fastLog().length, 2);
  // 앱을 다시 켜도(메모리 초기화) 기록으로 30분 쉼을 지킴
  const f2 = await engine(now + 48e3); await f2.e.fastTick(now + 48e3);
  assert.equal(f2.calls.ob.length, 0);
});

test('⚡ 막힌 코인은 그림자도 안 남김: 매수 막힘(block) · 🔁 re60 · BTC 15분 −0.3% · 호가 넓음 · 📏 호가÷손절 · 체결 매수 60% 미만 / 체결 못 받으면 모름(null)으로 기록', async () => {
  reset();
  let now = Date.now(), f = await engine(now);
  f.e.block = (ph, m) => (m === A ? '이미 보유' : '');
  await f.e.fastTick(now);
  assert.deepEqual(f.calls.ob, [B], '막힌 A 는 확인 요청도 안 함');
  // 🔁 re60: A 를 10분 전에 손절로 팔았음
  reset(); now = Date.now(); f = await engine(now);
  S.save('autRules', { active: ['re60'] });
  S.save('journal', [{ at: new Date(now - 10 * 60e3).toISOString(), opened: new Date(now - 30 * 60e3).toISOString(), market: A, name: 'AAA', entry: 1000, exit: 993, pct: -0.7, why: 'stop', mode: 'dry' }]);
  await f.e.fastTick(now);
  assert.deepEqual(f.calls.ob, [B]);
  f.e.cfg.re60 = false; f.e.fastAt = 0; S.save('fastLog', []); f.e.fastChk = {};
  await f.e.fastTick(now); assert.equal(f.calls.ob.at(-1), A, '⚙ re60 끄면 A 도 봄');
  // BTC 15분 −0.4%: 아무것도 안 봄
  reset(); now = Date.now(); f = await engine(now);
  f.e.polls = polls(now, { [A]: coin(), 'KRW-BTC': { px: k => (k === 0 ? 0.996e8 : 1e8), rate: () => 1e6 } });
  assert.equal(await f.e.fastTick(now), null); assert.equal(f.calls.ob.length, 0);
  // 호가 0.3% > 박스 돌파 문턱 기준 0.25%: 체결 요청 없이 끝 · 2분 뒤 다시 봄 (그 사이 다음 후보)
  reset(); now = Date.now(); f = await engine(now);
  f.e.sp[A] = 0.3;
  await f.e.fastTick(now);
  assert.deepEqual(f.calls.ob, [A]); assert.deepEqual(f.calls.ticks, []); assert.equal(fastLog().length, 0);
  await f.e.fastTick(now + 16e3); assert.equal(f.calls.ob.at(-1), B, '15초 뒤엔 다음 후보');
  // 📏 호가÷손절 막기가 켜져 있고(기준 0.15) 호가 0.2 ÷ 손절 0.85 = 0.24 → 안 남김 · 막기가 아직 안 켜졌으면 남김
  reset(); now = Date.now(); f = await engine(now);
  S.save('sprGate', { dry: { cut: 0.15, at: now - 1e3, why: 't' } });
  f.e.sp[A] = 0.2;
  await f.e.fastTick(now); assert.equal(fastLog().length, 0); assert.deepEqual(f.calls.ticks, []);
  reset(); now = Date.now(); f = await engine(now);
  f.e.sp[A] = 0.2;
  await f.e.fastTick(now); assert.equal(fastLog().length, 1); assert.equal(fastLog()[0].stopPct, 0.85);
  // 체결: 최근 1분 시장가 매수 50% → 안 남김 · 못 받으면 buy null 로 남김
  reset(); now = Date.now(); f = await engine(now);
  f.e.buy[A] = 50; await f.e.fastTick(now); assert.equal(fastLog().length, 0);
  reset(); now = Date.now(); f = await engine(now);
  f.e.buy[A] = 'fail'; await f.e.fastTick(now);
  assert.equal(fastLog().length, 1); assert.equal(fastLog()[0].buy, null);
});

test('⚡ 채점: 매도호가에 산 값부터 같은 재시뮬 · 산 봉은 산 값~종가로 자름 · 그 코인 실제 왕복(남은 호가 절반) · 👻 보정', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 }, rt = roundTripPct(cfg), rtOf = (m, sp) => J.roundTrip(cfg, m, sp);
  const t0 = Math.floor(Date.now() / 60e3) * 60e3 - 80 * 60e3, at = t0 + 30e3;
  const bar = (ms, o, h, l, c) => ({ candle_date_time_kst: kst(ms), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
  const e = { at, m: A, px: 1003, hi: 1000, valX: 8, buy: 80, sp: 0.2, stopPct: 0.65, targetPct: 1.1, btc: 0 };
  // 산 봉 안에서 산 시각 전 저점 990 (손절선 아래) → 잘라서 손절 아님 · 5분 뒤 목표
  const up = normCandles([...many(10, i => bar(t0 - (10 - i) * 60e3, 1000, 1001, 999, 1000)), bar(t0, 1000, 1004, 990, 1003), ...many(4, i => bar(t0 + (1 + i) * 60e3, 1003, 1005, 1002, 1004)), bar(t0 + 5 * 60e3, 1004, 1015, 1003, 1014), ...many(60, i => bar(t0 + (6 + i) * 60e3, 1014, 1014, 1014, 1014))]);
  const s = scoreFast(e, up, rt, rtOf, 0.05);
  const r = simTrade(nowBars(up, 1003, at), 1003, at, { stopPct: 0.65, targetPct: 1.1, rtPct: rt });
  assert.equal(r.why, 'target');
  assert.equal(rtOf(A, 0.2), 0.38);
  assert.equal(s.net, +(r.pct - (0.38 - 0.1 - rt) - 0.05).toFixed(3), '비용 = 실제 왕복 − 이미 낸 호가 절반 − 재시뮬이 뺀 것 · 보정 0.05');
  assert.equal(s.net, 0.77); assert.equal(s.xw, 't'); assert.equal(s.mx, 1.2);
  // 자르지 않았으면 손절이었음 (사기 전 저점)
  assert.equal(simTrade(up, 1003, at, { stopPct: 0.65, targetPct: 1.1, rtPct: rt }).why, 'stop');
  // 떨어지면 손절 + 같은 비용
  const dn = normCandles([...many(10, i => bar(t0 - (10 - i) * 60e3, 1000, 1001, 999, 1000)), bar(t0, 1000, 1003, 1000, 1003), ...many(70, i => bar(t0 + (1 + i) * 60e3, 1003 - i, 1003 - i, 994 - i, 995 - i))]);
  const d = scoreFast(e, dn, rt, rtOf, 0), rd = simTrade(nowBars(dn, 1003, at), 1003, at, { stopPct: 0.65, targetPct: 1.1, rtPct: rt });
  assert.equal(d.xw, 's'); assert.equal(d.net, +(rd.pct - 0.1).toFixed(3)); assert.ok(d.net < -0.8);
  assert.equal(scoreFast(e, up.slice(0, 20), rt, rtOf), null, '봉 모자라면 채점 안 함');
  // 일반 길(회의 등)이 15분 안에 같은 코인을 샀나
  const tr = (min, o = {}) => ({ at: new Date(at + (min + 20) * 60e3).toISOString(), opened: new Date(at + min * 60e3).toISOString(), market: A, pct: 0.4, via: 'meet', ...o });
  assert.deepEqual(fastLink(e, [tr(4)]), { nb: 1, nbMin: 4, nbPct: 0.4 });
  assert.deepEqual(fastLink(e, [tr(4, { via: 'fast' })]), { nb: 0 }, '빠른 길 자기 거래는 아님');
  assert.deepEqual(fastLink(e, [tr(20)]), { nb: 0 }, '15분 넘음');
  assert.deepEqual(fastLink(e, [], [{ market: A, via: 'meet', openedAt: at + 120e3 }]), { nb: 1, nbMin: 2 }, '아직 들고 있음');
});

test('⚡ 엔진 채점 (5분마다): 65분 지난 그림자 3개까지 · 1분봉 1번씩 · net·판 이유·일반 길 비교를 그림자에 적음 · 실패 2번이면 버림', async () => {
  reset();
  const now = Date.now(), t0 = Math.floor(now / 60e3) * 60e3 - 80 * 60e3, at = t0 + 30e3;
  const { e, calls } = await engine(now);
  e.polls = [];
  const bar = (ms, c) => ({ candle_date_time_kst: kst(ms), opening_price: c, high_price: c, low_price: c, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
  e.raw = { [A]: [...many(10, i => bar(t0 - (10 - i) * 60e3, 1000)), ...many(75, i => bar(t0 + i * 60e3, 1003 + i))] };
  for (const [m, a] of [[A, at], [B, at + 1e3], [C, at + 2e3], ['KRW-DDD', at + 3e3], ['KRW-EEE', now - 10 * 60e3]]) logFast({ at: a, m, px: 1003, hi: 1000, valX: 8, buy: 80, sp: 0.2, stopPct: 0.65, targetPct: 1.1, btc: 0 });
  S.save('journal', [{ at: new Date(at + 30 * 60e3).toISOString(), opened: new Date(at + 3 * 60e3).toISOString(), market: A, pct: -0.3, via: 'meet', mode: 'dry' }]);
  await e.fastTick(now); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(calls.candles, [A, B, C], '3개까지 · 10분 된 것은 아직');
  const l = fastLog();
  assert.equal(l[0].xw, 't'); assert.ok(l[0].net > 0.5); assert.equal(l[0].nb, 1); assert.equal(l[0].nbPct, -0.3); assert.equal(l[0].nbMin, 3);
  assert.equal(l[1].tries, 1); assert.equal(l[1].net, undefined, '봉 없음 → 한 번 더');
  e.fastScored = 0; await e.fastTick(now + 16e3); await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(calls.candles.slice(3), [B, C, 'KRW-DDD']);
  assert.equal(fastLog()[1].x, 1, '두 번 실패 → 버림');
});

// ── 켜기 시험
const T0 = Date.parse('2026-12-01T00:00:00Z');
const rowsOf = (n, f, gapMin = 200) => many(n, i => ({ at: T0 + i * gapMin * 60e3, m: 'KRW-C' + i, net: f(i) }));
test('⚡ 켜기 시험: 같은 코인 60분 안 = 한 묶음 · 묶음 20개 · 12시간 칸 8개 · 칸 t ≥ 3 · 앞뒤 모두 + → 확인 중 → 새 15묶음·96시간·평균 ≥ +0.05·칸 t ≥ 2 → 켬 · 유지/끔', () => {
  // 묶음: 한 코인이 50분 간격으로 40번 → 한 묶음
  const one = many(40, i => ({ at: T0 + i * 50 * 60e3, m: A, net: 0.5 }));
  assert.equal(fastEps(one).length, 1); assert.equal(fastTest(fastEps(one)).pass, false, '같은 코인 이어짐은 한 묶음');
  assert.equal(fastEps(many(3, i => ({ at: T0 + i * 61 * 60e3, m: A, net: 1 }))).length, 3, '61분 떨어지면 새 묶음');
  // 확실히 + (흔들림 있음) → 확인 중
  const good = i => 0.3 + (i % 3 - 1) * 0.4;
  const r30 = rowsOf(60, good);
  const T = fastTest(fastEps(r30));
  assert.equal(T.pass, true); assert.ok(T.m >= FAST.minM && T.t >= FAST.onT && T.h1 > 0 && T.h2 > 0);
  // (v163 고침) 칸은 12시간: 50시간 안에 몰린 60묶음(3시간 칸이면 17개)은 12시간 칸 5개뿐이라 아직 아님
  const dense = fastTest(fastEps(rowsOf(60, good, 50)));
  assert.equal(dense.pass, false); assert.ok(dense.m < FAST.minM, JSON.stringify(dense));
  const s1 = fastStep({}, r30, T0 + 60 * 200 * 60e3);
  assert.equal(s1.changed, 'cand'); assert.equal(s1.st.s, 'cand');
  // 새 묶음 15개 전엔 그대로
  const more = (n, gap = 400, f = good) => many(n, i => ({ at: s1.st.cand + (i + 1) * gap * 60e3, m: 'KRW-N' + i, net: f(i) }));
  assert.equal(fastStep(s1.st, [...r30, ...more(10)], s1.st.cand + 11 * 400 * 60e3).changed, undefined);
  // (v163 고침) 새 묶음 15개라도 96시간이 안 쌓였으면 아직 (며칠 이어지는 장 흐름 안에서만 확인하지 않게)
  const quick = fastStep(s1.st, [...r30, ...more(15, 200)], s1.st.cand + 16 * 200 * 60e3);
  assert.equal(quick.changed, undefined); assert.equal(quick.C.ready, false); assert.equal(quick.C.n, 15);
  const s2 = fastStep(s1.st, [...r30, ...more(15)], s1.st.cand + 16 * 400 * 60e3);
  assert.equal(s2.changed, 'on'); assert.equal(s2.st.s, 'on'); assert.ok(s2.nm >= FAST.minMean); assert.ok(s2.C.t >= FAST.confT);
  // (v163 고침) 확인 묶음 평균이 + 여도 +0.05% 미만이면 켜지 않음 (평균 > 0 만 보던 확인은 이어지는 흐름이 쉽게 통과)
  const thin = fastStep(s1.st, [...r30, ...more(15, 400, i => 0.02 + (i % 3 - 1) * 0.3)], s1.st.cand + 16 * 400 * 60e3);
  assert.equal(thin.changed, 'fail'); assert.ok(thin.nm > 0 && thin.nm < FAST.minMean, JSON.stringify(thin.C));
  // 확인 묶음이 마이너스면 실패 → 확인 전 기록은 버리고 새로 · 실패 횟수만큼 문턱을 올림 (켜기 t 3 → 4 · 확인 t 2 → 2.5)
  const bad = many(15, i => ({ at: s1.st.cand + (i + 1) * 400 * 60e3, m: 'KRW-N' + i, net: -0.4 }));
  const f = fastStep(s1.st, [...r30, ...bad], s1.st.cand + 16 * 400 * 60e3);
  assert.equal(f.changed, 'fail'); assert.equal(f.st.s, 'sh'); assert.equal(f.st.since, s1.st.cand); assert.equal(f.st.f, 1);
  assert.deepEqual([onTOf(0), onTOf(1), onTOf(2), onTOf(9)], [3, 4, 5, 5]); assert.equal(fastTest([], FAST, 1).onT, 4);
  // 옆 칸끼리 이어진 흐름은 t 를 줄임 (Newey-West): 같은 값이 두 칸씩 이어지면 그냥 t 보다 작음
  const pair = many(16, i => ({ t0: T0 + i * 12 * 3600e3, x: (i % 8 < 4 ? 0.4 : -0.2) + 0.05 }));
  assert.ok(blockNW(pair).t < blockNW(pair, 12, 0).t);
  // 유지: 최근 40묶음 평균 > 0 · t ≥ 1 → 마이너스로 바뀌면 끔 (켜는 문턱보다 낮은 문턱)
  const all = [...r30, ...more(15)];
  assert.equal(fastStep(s2.st, all, 0).changed, undefined);
  const weak = [...all, ...many(40, i => ({ at: s2.st.at + (i + 1) * 50 * 60e3, m: 'KRW-W' + i, net: i % 2 ? 0.08 : -0.02 }))];
  assert.equal(fastTest(fastEps(weak.slice(-40))).pass, false, '평균 +0.03 < 켜는 문턱 +0.05'); assert.equal(fastHold(fastEps(weak)).ok, true);
  assert.equal(fastStep(s2.st, weak, 0).changed, undefined, '켜는 문턱보다 약해도 평균 > 0 · t ≥ 1 이면 유지');
  const worse = [...all, ...many(40, i => ({ at: s2.st.at + (i + 1) * 50 * 60e3, m: 'KRW-W' + i, net: i % 2 ? 0.3 : -0.5 }))];
  const off = fastStep(s2.st, worse, 1e15);
  assert.equal(off.changed, 'off'); assert.equal(off.st.s, 'sh'); assert.equal(off.st.since, 1e15);
  // 앞 절반만 + → 안 켬
  const half = rowsOf(60, i => (i < 30 ? 0.8 + (i % 3 - 1) * 0.2 : -0.1 + (i % 3 - 1) * 0.2));
  assert.equal(fastTest(fastEps(half)).pass, false);
  // 12시간 칸이 모자라면(빽빽한 하루) 안 켬: 묶음 60개가 2시간 안
  assert.equal(fastTest(fastEps(rowsOf(60, good, 2))).pass, false);
});

// 아무 이득 없는 세계 (평균 0): 장 흐름(공유 잡음 · 이어짐) · 같은 코인 이어짐 · 매번 다시 봄 → 잘못 켜짐 ≤ 5% · 그대로 t ≥ 2 면 훨씬 많음 · 진짜 +면 켬
function world(W, seed, mu = 0) {
  let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const rows = [], ep = {}, recent = [];
  let t = 0, M = 0, lastT = 0;
  const sdM = Math.sqrt(W.rm) * W.sd, sdC = Math.sqrt(W.rc) * W.sd, sdE = Math.sqrt(1 - W.rm - W.rc) * W.sd;
  while (rows.length < W.N) {
    t += -Math.log(rnd()) * 60 / W.rate;
    const phi = Math.exp(-(t - lastT) / W.tau); M = phi * M + Math.sqrt(1 - phi * phi) * gauss(); lastT = t;
    const rc = recent.filter(x => t - x.at < 90 && t - x.at >= 30);
    const m = rc.length && rnd() < W.pc ? rc[Math.floor(rnd() * rc.length)].m : 'KRW-C' + Math.floor(rnd() * 1e9);
    const c = ep[m] && t - ep[m].at < 60 ? ep[m] : { c: gauss() }; c.at = t; ep[m] = c;
    recent.push({ m, at: t }); while (recent.length && t - recent[0].at > 120) recent.shift();
    rows.push({ at: T0 + Math.round(t * 60e3), m, net: mu + sdM * M + sdC * c.c + sdE * gauss() });
  }
  return rows;
}
function everOn(rows, step) { let st = {}; for (let i = 0; i < rows.length; i += 3) { const r = step(st, rows.slice(Math.max(0, i + 1 - FAST.keep), i + 1), rows[i].at + 65 * 60e3); st = r.st; if (st.s === 'on') return true; } return false; }
const naive = (st, rows) => { const eps = fastEps(rows), xs = eps.map(c => c.x), h = xs.length >> 1, mean = a => a.reduce((s, x) => s + x, 0) / a.length; return { st: { s: xs.length >= FAST.minC && mean(xs) >= FAST.minMean && J.tOf(xs) >= 2 && mean(xs.slice(0, h)) > 0 && mean(xs.slice(h)) > 0 ? 'on' : 'sh' } }; };
test('⚡ (v163 고침) 장 흐름이 6~24시간 이어지는 세계·1000줄에서도 잘못 켜짐 ≤ 5% (고치기 전 33% · 38%)', () => {
  const W = { rate: 2, rm: 0.3, rc: 0.2, sd: 0.8, pc: 0.5 }, runs = 60;
  for (const [name, w, s0] of [['6시간 1000줄', { ...W, N: 1000, tau: 360 }, 4001], ['24시간 300줄', { ...W, N: 300, tau: 1440 }, 5001]]) {
    let on = 0;
    for (let r = 0; r < runs; r++) if (everOn(world(w, s0 + r), fastStep)) on++;
    assert.ok(on / runs <= 0.05, `${name}: 잘못 켜짐 ${on}/${runs}`);
  }
});
test('⚡ 아무 이득 없는 세계: 장 흐름 공유 · 코인 이어짐 · 매번 다시 봐도 잘못 켜짐 ≤ 5% (그대로 묶음 t ≥ 2 면 > 10%) · 진짜 +0.4% 면 켬', () => {
  const Ws = [{ N: 300, rate: 1, tau: 60, rm: 0.3, rc: 0.2, sd: 0.8, pc: 0.5 }, { N: 300, rate: 3, tau: 60, rm: 0.5, rc: 0.2, sd: 0.8, pc: 0.7 }];
  const runs = 120;
  for (const [wi, W] of Ws.entries()) {
    let on = 0, nv = 0, pw = 0;
    for (let r = 0; r < runs; r++) { const rows = world(W, 1000 * wi + r + 1); if (everOn(rows, fastStep)) on++; if (everOn(rows, naive)) nv++; }
    for (let r = 0; r < 40; r++) if (everOn(world({ ...W, N: W.rate > 1 ? 1400 : 800 }, 5e5 + 1000 * wi + r, 0.4), fastStep)) pw++; // 확인에 96시간이 들어 기록이 길어야 (800~1000줄: 39/40 · 32/40 · 📊 v190 장치 19개라 기준이 조금 엄격 → 세계 2 는 1400줄)
    assert.ok(on / runs <= 0.05, `세계 ${wi + 1}: 잘못 켜짐 ${on}/${runs}`);
    assert.ok(nv / runs > 0.1, `세계 ${wi + 1}: 그대로 t ≥ 2 는 ${nv}/${runs}`);
    assert.ok(pw / 40 >= 0.5, `세계 ${wi + 1}: 진짜 + 를 켬 ${pw}/40`);
  }
});

test('⚡ 켜졌을 때 실제 매수: 평소 크기 ×0.25 (🚫 최소 크기 바닥 안 씀) · 미리 정한 손절·목표 · 매수 유형 fast · 정해진 말 · 그림자에 live', async () => {
  reset();
  const now = Date.now(), { e, said } = await engine(now);
  S.save('fastSt', { s: 'on', since: 0, at: now - 1e3 });
  assert.equal(fastGate(e.cfg, now).on, true);
  const r = await e.fastTick(now);
  assert.ok(r.buy?.krw > 5000);
  const p = e.st.positions[0], g = fastLog()[0];
  assert.equal(p.market, A); assert.equal(p.via, 'fast'); assert.equal(p.fl, 1); assert.equal(p.scalp, true); assert.equal(p.auto, true); assert.equal(p.fast, undefined, '⭐ 빠른 길(fast)과 섞지 않음');
  const szIn = { price: g.px, plan: { stop_price: g.px * (1 - g.stopPct / 100), target_price: g.px * (1 + g.targetPct / 100), size_pct: 100 }, atrPct: 0.4, cfg: e.cfg, equity: 1e6, cash: 1e6, dayLossLeftKRW: 3e4, scalp: true };
  const normal = sizePlan({ ...szIn, guardMult: 1 }), sz = fastSize(normal);
  assert.equal(p.cost, sz.krw); assert.equal(sz.krw, Math.floor(normal.krw * FAST.size));
  // (v163 고침) 예전엔 🚫 최소 크기(평소의 50%)로 올려 평소의 절반을 샀음
  assert.equal(e.cfg.minSizePct, 50); assert.ok(p.cost < sizePlan({ ...szIn, guardMult: FAST.size }).krw * 0.6);
  assert.equal(+((1 - p.stop / p.entry) * 100).toFixed(2), g.stopPct); assert.equal(+((p.target / p.entry - 1) * 100).toFixed(2), g.targetPct);
  assert.equal(e.st.day.trades, 1); assert.equal(e.st.day.fast, 1); assert.equal(g.live, 1);
  assert.ok(said.some(([a, t]) => a === 'BLITZ' && t === `⚡ AAA: 박스 돌파 + 거래대금 8배 — 기록상 빠른 매수가 비용 빼고 플러스라 작게 바로 삽니다 (${sz.krw.toLocaleString()}원, 손절 −${g.stopPct}%).`));
  assert.equal(J.ENTRY_LABEL.fast, '⚡ 빠른 돌파');
  // 🧭 실제 빠른 매수 성적이 나쁘면 쉼 (그림자는 계속)
  S.save('journal', many(15, i => ({ at: new Date(now - (20 - i) * 3600e3).toISOString(), market: 'KRW-Z' + i, pct: -0.6 + (i % 2) * 0.1, mode: 'dry', via: 'fast' })));
  assert.ok(J.entryOff(e.cfg, 'fast', now));
});

test('⚡ 실제 매수 막기: 직접 주문 모드 · 보유 한도(block) · 빠른 보유 1개 · 하루 6번 · 같은 코인 결재 대기·회의가 막 사는 중 · 쉬는 중', async () => {
  const run = async (prep, now = Date.now()) => { reset(); const f = await engine(now); S.save('fastSt', { s: 'on', since: 0, at: now }); prep(f.e, now); const r = await f.e.fastTick(now); return { ...f, r }; };
  // 직접 주문: 감시도 안 함 (요청 0)
  let f = await run(e => { e.cfg.mode = 'hand'; });
  assert.equal(f.r, null); assert.equal(f.calls.ob.length, 0); assert.equal(fastLog().length, 0);
  // 빠른 돌파 보유 1개: 그림자는 남고 안 삼
  f = await run(e => { e.st.positions = [{ id: 'z', market: 'KRW-ZZZ', via: 'fast', cost: 5e4, qty: 1, entry: 5e4, stop: 1, target: 1e9, mode: 'dry', scalp: true }]; });
  assert.equal(fastLog().length, 1); assert.equal(f.r.buy, null); assert.equal(f.e.st.positions.length, 1);
  assert.ok(f.logs.some(t => /빠른 돌파 보유는 1개까지/.test(t)));
  // 하루 6번
  f = await run(e => { e.st.day.fast = 6; });
  assert.equal(f.r.buy, null); assert.ok(f.logs.some(t => /오늘 빠른 매수 6번을 다 씀/.test(t)));
  // 같은 코인 결재 대기 · 회의(approve)·🚩 선발대가 막 사기 시작함(3분)
  f = await run(e => { e.st.pending = { market: A, name: 'AAA' }; });
  assert.equal(f.r.buy, null); assert.equal(f.e.st.positions.length, 0);
  f = await run((e, now) => { e.apM = { m: A, at: now - 60e3 }; });
  assert.equal(f.r.buy, null); assert.ok(f.logs.some(t => /회의가 방금 이 코인을 사기 시작함/.test(t)));
  f = await run((e, now) => { e.apM = { m: A, at: now - 200e3 }; });
  assert.ok(f.r.buy?.krw > 0, '3분 지나면 됨');
  // 🧭 쉬는 중: 그림자는 남고 안 삼
  f = await run((e, now) => S.save('entryOff', { fast: { until: now + 86400e3, at: now, why: '최근 15번 평균 -0.55%' } }));
  assert.equal(f.r.buy, null); assert.equal(fastLog().length, 1);
  assert.ok(f.said.some(([a, t]) => a === 'BLITZ' && /쉬는 중이에요 \(그림자 기록은 계속\)/.test(t)));
  // 진짜 block: 동시 보유 한도 → 그림자도 안 남김 · 빠른 매수 중인 코인은 회의·선발대가 못 삼
  f = await run(e => { delete e.block; e.cfg.maxOpen = 1; e.st.positions = [{ id: 'y', market: 'KRW-YYY', via: 'meet', cost: 5e4, qty: 1, entry: 5e4, stop: 1, target: 1e9, mode: 'dry', scalp: true }]; });
  assert.equal(f.r, null); assert.equal(fastLog().length, 0); assert.equal(f.calls.ob.length, 0);
  f.e.cfg.maxOpen = 30; f.e.st.positions = []; f.e.fastIn = A;
  assert.match(f.e.block(f.e.ph(), A), /빠른 돌파로 사는 중/); assert.equal(f.e.block(f.e.ph(), B), '');
  // 회의 approve 는 같은 코인 표시(apM)를 남김
  f.e.fastIn = null; f.e.st.pending = { id: 'q', market: B, name: 'BBB', price: 1003, krw: 3e4, stopPct: 0.8, targetPct: 1.4, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }] };
  f.e.block = () => '막음';
  await f.e.approve('자동 승인 (스캘핑)');
  assert.equal(f.e.apM?.m, B); assert.equal(f.e.st.positions.length, 0);
});

test('⚡ ⚙ fastLane 끄면 예전 그대로: 감시·확인 요청·기록·채점 없음 · 기본은 켬 · 설정 화면·카드·매수 유형 이름', async () => {
  reset();
  const now = Date.now(), { e, calls } = await engine(now);
  e.cfg.fastLane = false;
  logFast({ at: now - 70 * 60e3, m: C, px: 1003, hi: 1000, valX: 8, buy: 80, sp: 0.2, stopPct: 0.65, targetPct: 1.1, btc: 0 });
  assert.equal(await e.fastTick(now), null); await new Promise(r => setTimeout(r, 10));
  assert.equal(calls.ob.length + calls.ticks.length + calls.candles.length, 0); assert.equal(fastLog().length, 1);
  assert.deepEqual(fastGate(e.cfg, now), { on: false, s: 'off', why: '⚙에서 꺼짐 (감시 안 함)' });
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /if \(scalp && this\.cfg\.fastLane !== false\) await this\.fastTick\(\)/);
  assert.equal(S.DEFAULT_SETTINGS.fastLane, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(html, /⚡ 빠른 돌파 매수 \(그림자로 확인되면 작게 바로\)<select name="fastLane">/);
  assert.match(html, /<h2>⚡ 빠른 돌파<\/h2>[^\n]*<div id="fastcard"><\/div>/);
  assert.match(main, /f\.elements\.fastLane\.value = String\(c\.fastLane !== false\)/); assert.match(main, /c\.fastLane = f\.elements\.fastLane\.value !== 'false'/);
  // 카드 통계: 묶음·평균·실제 빠른 매수
  const L4 = [{ at: T0, m: A, net: 0.4, nb: 1, nbPct: -0.2 }, { at: T0 + 30 * 60e3, m: A, net: 0.2 }, { at: T0, m: B, net: -0.1 }, { at: T0, m: C }];
  const st = fastStats(L4, [{ via: 'fast', mode: 'dry', pct: 0.5 }, { via: 'meet', mode: 'dry', pct: 1 }], 'dry', T0 + 3600e3);
  assert.equal(st.n, 4); assert.equal(st.sc, 3); assert.equal(st.wait, 1); assert.equal(st.T.n, 2); assert.equal(st.T.mean, 0.1);
  // (v163 고침) 16시간 넘게 채점 못 한 줄(앱이 꺼져 있었음)·닫힌 줄(x)은 '대기'에서 빠짐
  assert.equal(fastStats(L4, [], 'dry', T0 + 17 * 3600e3).wait, 0); assert.equal(fastStats([{ at: T0, m: C, x: 1 }], [], 'dry', T0 + 3600e3).wait, 0);
  assert.deepEqual(st.live, { n: 1, avg: 0.5 }); assert.deepEqual(st.nb, { n: 1, avg: -0.2, ghost: 0.4 });
});

// ── v163 고침 (검증 지적)
const hold = () => { let open; const p = new Promise(r => (open = r)); return { p, open }; };
const pendOf = (m, x = {}) => ({ id: 'q', market: m, name: m.slice(4), price: 1003, planPx: 1003, krw: 3e4, stopPct: 0.8, targetPct: 1.4, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }], ...x });
const posOf = (m, x = {}) => ({ id: 'y' + m, market: m, name: m.slice(4), via: 'meet', cost: 5e4, qty: 50, entry: 1000, stop: 1, initStop: 1, target: 1e9, mode: 'dry', scalp: true, openedAt: Date.now(), ...x });
test('⚡ (v163 고침) 매수 잠금 ①: 회의 결재 매수가 도는 동안 빠른 돌파는 안 삼 → 하루 횟수·동시 보유를 같이 넘지 않음', async () => {
  // ① 회의(approve) 가 B 를 사는 중(시세 기다림) · 하루 2번 중 1번 씀 → 그 사이 ⚡ 가 A 를 사면 3번이 됐음
  reset();
  let now = Date.now(), f = await engine(now), e = f.e, gate = hold();
  S.save('fastSt', { s: 'on', since: 0, at: now - 1e3 });
  delete e.block; Object.assign(e.cfg, { maxOpen: 2, maxTradesPerDay: 2, approvalMaxMovePct: 0.7 }); e.st.day.trades = 1; e.st.positions = [posOf('KRW-YYY')]; e.st.cash = 9e5;
  const tk = e.api.ticker; e.api.ticker = async ms => { if ([].concat(ms).includes(B)) await gate.p; return tk(ms); };
  e.st.pending = pendOf(B);
  const ap = e.approve('자동 승인 (스캘핑)');
  await new Promise(r => setTimeout(r, 5));
  const n1 = e.buyN, r = await e.fastTick(now);
  gate.open(); await ap;
  assert.equal(e.st.day.trades, 2, '하루 2번을 넘지 않음'); assert.deepEqual(e.st.positions.map(p => p.market), ['KRW-YYY', B]);
  assert.ok(r?.ghost, '그림자는 그대로 남김'); assert.equal(r.buy, null);
  assert.ok(f.logs.some(t => /빠른 매수 안 함 \(회의·선발대 매수 주문이 도는 중\)/.test(t)));
  assert.equal(n1, 1, '회의 매수가 잠금을 잡음'); assert.equal(e.buyN, 0);
  // 🚩 선발대(scout) 와 ✂ 나머지(splitFill) 도 같은 잠금
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /async scout\(pick, total, need, now = Date\.now\(\)\) \{ return this\.buyLock\(/); assert.match(src, /async splitFill\(pos, px\) \{ return this\.buyLock\(/);
});
test('⚡ (v163 고침) 매수 잠금 ②: 빠른 매수가 현금을 보는 중(아직 횟수 전)에 회의가 승인 → 둘 중 하나만 삼 (하루 2번·동시 보유를 넘지 않음)', async () => {
  reset();
  const now = Date.now(), f = await engine(now), e = f.e, gate = hold();
  S.save('fastSt', { s: 'on', since: 0, at: now - 1e3 });
  delete e.block; Object.assign(e.cfg, { maxOpen: 2, maxTradesPerDay: 2, approvalMaxMovePct: 0.7 }); e.st.day.trades = 1; e.st.positions = [posOf('KRW-YYY')]; e.st.cash = 9e5;
  const cs = e.broker.cashKRW.bind(e.broker); e.broker.cashKRW = async st => { if (e.fastIn) await gate.p; return cs(st); };
  const fr = e.fastTick(now);
  await new Promise(r => setTimeout(r, 5));
  assert.equal(e.fastIn, A, '⚡ 가 block 을 지나 현금을 기다리는 중 (하루 횟수는 아직 1)'); assert.equal(e.st.day.trades, 1);
  e.st.pending = pendOf(B);
  const ap2 = e.approve('자동 승인 (스캘핑)');
  await new Promise(r => setTimeout(r, 30));
  gate.open(); await fr; await ap2;
  assert.equal(e.st.day.trades, 2, '하루 2번을 넘지 않음'); assert.equal(e.st.positions.length, 2, '동시 보유 2개를 넘지 않음');
  assert.equal(e.buyN, 0); assert.equal(e.fastIn, null);
});
test('⚡ (v163 고침) 🤖 오토 모드: 매수 횟수(maxBuys)·고른 코인을 지킴 · 빠른 매수도 횟수에 셈', async () => {
  const run = async au => { reset(); const now = Date.now(), f = await engine(now); S.save('fastSt', { s: 'on', since: 0, at: now }); f.e.st.auto = { on: true, coins: [], maxBuys: 0, bought: 0, ...au }; const r = await f.e.fastTick(now); return { ...f, r }; };
  let f = await run({ maxBuys: 1, bought: 1 });
  assert.equal(f.r.buy, null); assert.ok(f.logs.some(t => /오토 모드 매수 1번을 다 씀/.test(t))); assert.equal(f.e.st.positions.length, 0);
  f = await run({ coins: ['XRP'] });
  assert.equal(f.r.buy, null); assert.ok(f.logs.some(t => /오토 모드에서 고른 코인이 아님/.test(t)));
  f = await run({ coins: ['AAA'], maxBuys: 2, bought: 1 });
  assert.ok(f.r.buy?.krw > 0); assert.equal(f.e.st.auto.bought, 2);
});
test('⚡ (v163 고침) 호가를 못 받으면 매수값 = 시세 + 호가 절반 (채점이 호가 절반을 이미 낸 값으로 봄)', async () => {
  reset();
  let now = Date.now(), f = await engine(now);
  f.e.api.orderbook = async () => []; f.e.wideSv = { at: now, list: [{ m: A, sp: 0.2 }] };
  let r = await f.e.fastTick(now);
  assert.equal(r.ghost.m, A); assert.equal(r.ghost.px, +(1003 * 1.001).toPrecision(8), '시세 1003 + 호가 0.2%의 절반'); assert.equal(r.ghost.sp, 0.2);
});
test('⚡ (v163 고침) 매도호가가 박스 위 +0.1~0.6% 밖이면(그새 늦음·박스로 내려옴) 그림자도 매수도 안 함', async () => {
  let now, f, r;
  for (const bid of [1012, 999]) {
    reset(); now = Date.now(); f = await engine(now);
    f.e.api.orderbook = async ms => [].concat(ms).map(m => ob(m, bid, 0.1));
    r = await f.e.fastTick(now);
    assert.equal(r, null, `매도호가 ${bid * 1.001}`); assert.equal(fastLog().length, 0); assert.equal(f.calls.ticks.length, 0, '체결 요청도 안 함');
  }
});
test('⚡ (v163 고침) 📏 미끄러짐 기준은 직전 체결가 (매도호가 기준이면 적게 배움)', async () => {
  reset(); S.save('slips', []);
  let now = Date.now(), f = await engine(now);
  S.save('fastSt', { s: 'on', since: 0, at: now - 1e3 });
  f.e.api.ticks = async () => ticksOf(now, 80).map((k, i) => ({ ...k, trade_price: i ? 1001 : 1002 }));
  f.e.broker.buy = async (st, m, krw) => { const avg = 1005, qty = krw / avg; st.cash -= krw; return { uuid: 'u1', avg, qty, cost: krw }; };
  const r = await f.e.fastTick(now);
  assert.ok(r.buy?.krw > 0);
  const sl = J.slips().at(-1);
  assert.equal(sl.market, A); assert.equal(sl.pct, +((1005 / 1002 - 1) * 100).toFixed(3), '직전 체결가 1002 기준 (매도호가 1004 기준이면 0.1%)');
});
test('⚡ (v163 고침) 회의가 ⚡ 포지션에 ➕ 더 사면 회의 유형(meet)으로 바뀜 (🧭·⚡ 카드 실제 성적에 안 섞임 · fl 표시)', async () => {
  reset(); const now = Date.now(), f = await engine(now);
  f.e.st.positions = [posOf(A, { id: 'f1', via: 'fast', fl: 1, qty: 10, entry: 1003, cost: 10030, stop: 996, initStop: 996, target: 1014 })];
  f.e.st.pending = pendOf(A, { topUp: 'f1' }); f.e.cfg.approvalMaxMovePct = 0.7;
  await f.e.approve('자동 승인 (스캘핑)');
  assert.equal(f.e.st.positions.length, 1); assert.ok(f.e.st.positions[0].qty > 10);
  assert.equal(f.e.st.positions[0].via, 'meet'); assert.equal(f.e.st.positions[0].fl, 1);
});
test('⚡ (v163 고침) 16시간 넘게 못 매긴 그림자(앱이 꺼져 있었음)는 닫음 → 카드 \'대기\'에서 빠짐', async () => {
  reset(); const now = Date.now(), f = await engine(now);
  logFast({ at: now - 17 * 3600e3, m: C, px: 1003, hi: 1000, valX: 8, buy: 80, sp: 0.2, stopPct: 0.65, targetPct: 1.1, btc: 0 });
  await f.e.fastScore(now);
  assert.equal(fastLog()[0].x, 1); assert.equal(fastStats(fastLog(), [], 'dry', now).wait, 0); assert.equal(f.calls.candles.length, 0);
});
test('⚡ (v163 고침) 크기 fastSize: 평소의 1/4 · 🚫 최소 크기로 올리지 않음 · 5,000원 미만이면 안 삼 · 다른 거절은 그대로', () => {
  assert.deepEqual(fastSize({ krw: 100000, stopPct: 0.7, targetPct: 1.2, maxLossKRW: 800 }), { krw: 25000, stopPct: 0.7, targetPct: 1.2, maxLossKRW: 200, sizeK: 0.25 });
  assert.equal(fastSize({ krw: 60000, maxLossKRW: 500, reject: '최소 크기 50% 미만', raisedFrom: 1 }).krw, 15000);
  assert.equal(fastSize({ krw: 60000, maxLossKRW: 500, raisedFrom: 30000 }).raisedFrom, undefined);
  assert.match(fastSize({ krw: 16000, maxLossKRW: 100 }).reject, /5,000원/);
  assert.equal(fastSize({ krw: 0, reject: '현금 부족' }).reject, '현금 부족');
});
