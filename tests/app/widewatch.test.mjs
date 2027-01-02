// 📡 업비트·바이낸스 선행 감시 넓히기 (v162): 호가 조사 · 목록 순서·상한 · 요청 나누기 · 덜 쌓인 코인 · w 태그 · 자가 점검 · 끄면 예전 그대로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { bookImbalance } from '../../app/js/ta.js';
import { UpbitLead, _resetUpbit, UPBIT } from '../../app/js/upbit.js';
import { BinanceLead, _resetBinance, BINANCE, bnStat, bnLine } from '../../app/js/binance.js';
import { spreadMaxOf, upGateLog } from '../../app/js/upgate.js';
import { roundTripPct } from '../../app/js/risk.js';
const W = await import('../../app/js/upgate.js'); // 📡 넓힌 감시 (바뀌기 전 코드엔 WIDE·wideOff 등이 없음 → 아래 시험이 실패해야 함)
const WIDE = W.WIDE || { surveyMin: 5, topN: 150, obChunk: 30, minValKRW: 3e7, maxMarkets: 120, warmN: 20, minN: 15 };

const RELAY_RE = new RegExp(readFileSync(new URL('../../relay/Caddyfile', import.meta.url), 'utf8').match(/path_regexp ms (\^\/upbit\/ticker\/\S+\$)/)[1]);
const ob = (market, sp) => ({ market, orderbook_units: [{ ask_price: 1000 * (1 + sp / 100), bid_price: 1000, ask_size: 5, bid_size: 5 }] });
const M = s => `KRW-${s}`;

async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, relayIP: '', confirmEntry: false, chaseWait: false, driftWait: false });
  delete e.cfg.wideWatch; // 기본값 (켬)
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.upBlock = {};
  e.st.lastCycle = 0; e.st.lastEarly = 0; e.st.watch = { at: Date.now(), coins: [] }; e.st.reArm = []; // 🔁 v203 재진입 감시는 이 시험 밖
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  const calls = { ticker: [], orderbook: [] };
  e.bt = {}; // 빗썸 가격 (없으면 1000)
  e.api = {
    ticker: async ms => { ms = [].concat(ms); calls.ticker.push(ms); return ms.map(m => ({ market: m, trade_price: e.bt[m] ?? 1000, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })); },
    orderbook: async ms => { ms = [].concat(ms); calls.orderbook.push(ms); return ms.map(m => ob(m, e.sp?.[m] ?? 0.1)); },
    warnings: async () => (e.warned || []).map(market => ({ market })),
    candles: async () => [], ticks: async () => [],
  };
  return { e, said, logs, calls };
}
// 업비트·바이낸스 가짜 응답 (요청 주소 기록)
function fakeNet({ up = {}, usd = {}, failDirect = false, failW = false } = {}) {
  const urls = [];
  globalThis.fetch = async (u, init = {}) => {
    urls.push(u);
    if (u.includes('api.binance.com')) {
      const syms = JSON.parse(decodeURIComponent(new URL(u).searchParams.get('symbols')));
      if (failW && syms.length > 1 && !syms.includes('BTCUSDT')) return { ok: false, status: 400, json: async () => ({}) };
      return { ok: true, json: async () => syms.map(s => ({ symbol: s, price: String(usd[`KRW-${s.slice(0, -4)}`] ?? (s === 'BTCUSDT' ? 70000 : 1)) })) };
    }
    if (failDirect && u.startsWith('https://api.upbit.com')) throw new TypeError('blocked');
    const ms = u.includes('/upbit/ticker/') ? u.split('/upbit/ticker/')[1].split(',') : new URL(u).searchParams.get('markets').split(',');
    if (failW && ms.some(m => /^KRW-W/.test(m))) return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    return { ok: true, json: async () => ms.map(m => ({ market: m, trade_price: up[m] ?? 1000 })) };
  };
  return urls;
}
// 1분 전체 시세 2번(30분 간격) → 최근 1시간 거래대금 = 30분 차이 × 2
const pollsOf = (now, hv) => [{ at: now - 30 * 60e3, acc: Object.fromEntries(Object.keys(hv).map(m => [m, 0])), px: {} }, { at: now, acc: Object.fromEntries(Object.entries(hv).map(([m, v]) => [m, v / 2])), px: {} }];
const reset = () => { S.save('upGate', []); S.save('wideOff', {}); S.save('journal', []); _resetUpbit(); _resetBinance(); };
const upMarkets = (e, ms, now) => { e.up = new UpbitLead(); e.up.markets = new Set(ms); e.up.marketsAt = now; };
const bnMarkets = (e, syms, now) => { e.bn = new BinanceLead(); e.bn.markets = new Set(syms); e.bn.marketsAt = now; };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('📡 호가 조사: 거래대금 상위(시간당 3천만↑) · 스테이블·유의·공지 막힘·이미 감시 중 빼고 · 문턱과 같은 호가 계산 · 문턱 기준(spreadMaxOf) 따라감', async () => {
  reset();
  const { e, calls } = await engine(), now = Date.now();
  e.st.watch.coins = [{ m: M('EEE') }];
  e.st.upBlock = { [M('DDD')]: now + 3600e3 };
  e.warned = [M('GGG')];
  e.sp = { [M('AAA')]: 0.1, [M('BBB')]: 0.4, [M('FFF')]: 0.28 };
  e.polls = pollsOf(now, { [M('AAA')]: 5e8, [M('BBB')]: 4e8, [M('CCC')]: 1e7, [M('USDT')]: 9e9, [M('DDD')]: 3e8, [M('EEE')]: 2e8, [M('FFF')]: 1e8, [M('GGG')]: 6e8 });
  const sv = await e.wideSurvey(now);
  assert.deepEqual(calls.orderbook, [[M('AAA'), M('BBB'), M('FFF')]], '거래대금 순 · 바닥 미만(CCC)·스테이블·공지 막힘(DDD)·이미 감시(EEE)·빗썸 유의(GGG)는 안 받음');
  assert.deepEqual(sv.list.map(x => x.m), [M('AAA'), M('BBB'), M('FFF')]);
  for (const x of sv.list) assert.equal(x.sp, bookImbalance(ob(x.m, e.sp[x.m])).spreadPct, '문턱과 같은 계산');
  assert.equal(sv.lim.upbit, spreadMaxOf([], roundTripPct(e.cfg), 'upbit').max); assert.equal(sv.lim.upbit, 0.25);
  upMarkets(e, [M('BTC'), M('AAA'), M('BBB'), M('FFF'), M('EEE')], now);
  const r = e.wideFor('upbit', [M('EEE'), M('BTC')], m => e.up.markets.has(m), UPBIT.maxMarkets, now);
  assert.deepEqual(r.extra, [M('AAA')], '호가 0.25% 넘는 BBB(0.4)·FFF(0.28)는 안 붙임');
  // 문턱 기준이 결과로 풀리면(0.25 → 0.3, 업비트만) 그 기준을 그대로 씀 — 상수가 아님
  const rt = roundTripPct(e.cfg);
  S.save('upGate', Array.from({ length: 15 }, (_, i) => ({ at: now - (100 - i) * 60e3, kind: 'upbit', m: M('X' + i), px: 1, ok: false, tags: ['spread'], why: ['호가 차이 넓음 (0.28%)'], info: { spread: 0.28 }, ret: 1 })));
  assert.equal(spreadMaxOf(undefined, rt, 'upbit').max, 0.3);
  const sv2 = await e.wideSurvey(now + 5 * 60e3);
  assert.deepEqual(sv2.lim, { upbit: 0.3, binance: 0.25 });
  assert.deepEqual(e.wideFor('upbit', [M('BTC')], m => e.up.markets.has(m), UPBIT.maxMarkets, now + 5 * 60e3).extra, [M('AAA'), M('FFF')]);
  bnMarkets(e, ['BTC', 'AAA', 'FFF'], now);
  assert.deepEqual(e.wideFor('binance', [M('BTC')], m => e.bn.markets.has(m.slice(4)), BINANCE.maxMarkets, now + 5 * 60e3).extra, [M('AAA')], '바이낸스는 바이낸스 기준(0.25) · 바이낸스에 있는 코인만');
});

test('📡 1분 시세가 20분 안 됐으면(얇은 기록) 조사 안 함 → 예전 목록 그대로', async () => {
  reset();
  const { e, calls } = await engine(), now = Date.now();
  e.polls = [{ at: now - 5 * 60e3, acc: { [M('AAA')]: 0 }, px: {} }, { at: now, acc: { [M('AAA')]: 1e9 }, px: {} }];
  assert.equal(await e.wideSurvey(now), null);
  assert.equal(calls.orderbook.length, 0);
  upMarkets(e, [M('BTC'), M('AAA')], now);
  assert.deepEqual(e.wideFor('upbit', [M('BTC')], () => true, 60, now), { base: [M('BTC')], extra: [], wide: [] });
});

test('📡 감시 목록: 보유 → 지난 스캔 → BTC → 넓힌 코인(거래대금 순) · 소스마다 120개 · 예전 목록 요청(60개)은 그대로 · 넓힌 쪽은 60·100개씩 따로', async () => {
  reset();
  const { e, calls } = await engine(), now = Date.now();
  const pos = Array.from({ length: 10 }, (_, i) => M('P' + i)), scan = Array.from({ length: 70 }, (_, i) => M('S' + i)), sur = Array.from({ length: 100 }, (_, i) => M('W' + i));
  e.st.positions = pos.map(m => ({ market: m }));
  e.st.watch.coins = scan.map(m => ({ m }));
  e.wideSv = { at: now, list: sur.map((m, i) => ({ m, sp: 0.1, v: 1e9 - i * 1e6 })), lim: { upbit: 0.25, binance: 0.25 } };
  upMarkets(e, [M('BTC'), ...pos, ...scan, ...sur], now);
  const urls = fakeNet();
  const today = [...new Set([...pos, ...scan, M('BTC')])].slice(0, UPBIT.maxMarkets); // 바뀌기 전 목록 계산 그대로
  const n = await e.upbitPoll(now);
  assert.equal(n, WIDE.maxMarkets);
  const upReq = urls.map(u => new URL(u).searchParams.get('markets').split(','));
  assert.deepEqual(upReq[0], today, '첫 요청 = 예전 목록 그대로');
  const rest = [...pos, ...scan, M('BTC')].slice(60).concat(sur.slice(0, 120 - 81));
  assert.deepEqual(upReq.slice(1).flat(), rest, '상한 넘었던 예전 코인 먼저, 그다음 넓힌 코인 거래대금 순');
  assert.ok(upReq.every(r => r.length <= 60), '업비트는 60개씩 (전달 서버 경로 한도)');
  assert.deepEqual(calls.ticker[0], today, '빗썸도 예전 목록 요청 먼저'); assert.ok(calls.ticker.every(r => r.length <= 100));
  assert.deepEqual([...e.wideSet.upbit], sur.slice(0, 39), 'w 대상 = 넓혀서만 생긴 코인');
  assert.deepEqual(e.wideNow.upbit, { n: 120, k: 39, lim: 0.25, on: true, at: now });
  const last = e.up.h.at(-1);
  assert.equal(Object.keys(last.up).length, 120); assert.equal(Object.keys(last.bt).length, 120);
  // 바이낸스: BTC 먼저 · 예전 요청 그대로 · 넓힌 코인은 따로 한 번 (symbols= JSON 배열, 전체 기호 안 받음)
  bnMarkets(e, ['BTC', ...[...pos, ...scan, ...sur].map(m => m.slice(4))], now);
  urls.length = 0; calls.ticker.length = 0;
  await e.binancePoll(now);
  const syms = urls.map(u => JSON.parse(decodeURIComponent(new URL(u).searchParams.get('symbols'))));
  const bToday = [...new Set([M('BTC'), ...pos, ...scan])].slice(0, BINANCE.maxMarkets);
  assert.equal(urls.length, 2); assert.ok(urls.every(u => u.includes('/api/v3/ticker/price?symbols=')));
  assert.deepEqual(syms.find(s => s[0] === 'BTCUSDT'), bToday.map(m => m.slice(4) + 'USDT'));
  assert.equal(syms.flat().length, 120);
  assert.deepEqual(calls.ticker.find(r => r[0] === M('BTC')), bToday);
});

test('📡 전달 서버로 받을 때: 업비트 요청마다 60개 이하라 서버 경로 규칙에 맞음', async () => {
  reset();
  const { e } = await engine(), now = Date.now();
  e.cfg.relayIP = '1.2.3.4'; e.cfg.relayKey = 'k';
  const sur = Array.from({ length: 110 }, (_, i) => M('W' + i));
  e.wideSv = { at: now, list: sur.map((m, i) => ({ m, sp: 0.1, v: 1e9 - i })), lim: { upbit: 0.25, binance: 0.25 } };
  upMarkets(e, [M('BTC'), ...sur], now);
  const urls = fakeNet({ failDirect: true });
  assert.equal(await e.upbitPoll(now), 111);
  const relay = urls.filter(u => u.includes('/upbit/ticker/')).map(u => new URL(u).pathname);
  assert.equal(relay.length, 3);
  for (const p of relay) assert.match(p, RELAY_RE);
});

test('📡 넓혀서 생긴 코인은 기록 20번(약 5분) 쌓이기 전엔 신호 안 냄 · 예전 목록 코인은 지금처럼 5번부터', async () => {
  reset();
  const run = async (n) => {
    const { e } = await engine(); let t = Date.now();
    e.st.watch.coins = [{ m: M('B') }];
    e.wideSv = { at: t, list: [{ m: M('W'), sp: 0.1, v: 5e8 }], lim: { upbit: 0.25, binance: 0.25 } };
    upMarkets(e, [M('BTC'), M('B'), M('W')], t);
    const up = {}; fakeNet({ up });
    for (let i = 0; i < n; i++) { e.wideSv.at = t; await e.upbitPoll(t); t += 15e3; }
    up[M('B')] = 1010; up[M('W')] = 1015; e.wideSv.at = t;
    await e.upbitPoll(t);
    return { e, t };
  };
  const cold = await run(8);
  assert.ok(cold.e.wideSet.upbit.has(M('W')));
  const ev = cold.e.upbitEarly(cold.t);
  assert.equal(ev.focus[0].market, M('B'), 'W가 더 크게 올랐지만 기록 9번이라 안 쏨');
  assert.equal(ev.w, undefined); assert.equal(ev.focus[0].w, undefined);
  assert.equal(cold.e.up.leads(cold.t).find(l => l.market === M('W')).n, 9);
  const warm = await run(WIDE.warmN);
  const ev2 = warm.e.upbitEarly(warm.t);
  assert.equal(ev2.focus[0].market, M('W')); assert.equal(ev2.w, 1); assert.equal(ev2.focus[0].w, 1);
  assert.match(ev2.text, /넓힌 감시/);
  assert.equal(warm.e.upbitEarly(warm.t + 1)?.focus[0].market, M('B'), '쿨다운 30분은 그대로 (W는 다시 안 쏨)');
});

test('📡 w 태그: 문턱 기록 → 회의 → 결재 → 보유 → 거래까지 (넓힌 코인이 아니면 없음)', async () => {
  reset();
  const { e } = await engine();
  const f = { market: M('W'), name: '더블유', lead: { up1m: 1, bt1m: 0, gapPct: -1, usualGapPct: 0 }, w: 1 };
  await e.upbitGate({ kind: 'upbit', w: 1, focus: [f] }, Date.now());
  assert.equal(upGateLog().at(-1).w, 1);
  await e.upbitGate({ kind: 'binance', focus: [{ ...f, w: undefined, market: M('B') }] }, Date.now());
  assert.equal('w' in upGateLog().at(-1), false);
  // 회의: 넓힌 신호로 연 회의만 viaW (회의는 막아서 바로 끝냄)
  e.block = () => '테스트로 막음';
  e.cycle = e.constructor.prototype.cycle;
  await e.earlyMeet({ kind: 'upbit', w: 1, focus: [f], who: 'DIANA', text: 'x' });
  assert.equal(e.via, 'upbit'); assert.equal(e.viaW, 1);
  await e.earlyMeet({ kind: 'upbit', focus: [{ ...f, w: undefined }], who: 'DIANA', text: 'x' });
  assert.equal(e.viaW, 0);
  // 결재 카드 → 보유 → 거래
  e.block = () => '';
  e.via = 'upbit'; e.viaW = 1;
  const res = { market: M('W'), name: '더블유', regime: 'risk_on', decision: 'BUY', pick: { market: M('W'), name: '더블유', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } }, plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} };
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ qty: krw / px, avg: px, cost: krw, fee: 0 }), sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  await e.propose(res);
  const pos = e.st.positions.find(p => p.market === M('W'));
  const card = e.st.pending;
  assert.ok(pos || card, '샀거나 결재 대기');
  if (!pos) { assert.equal(card.w, 1); await e.approve('승인'); }
  const p2 = e.st.positions.find(p => p.market === M('W'));
  assert.equal(p2.w, 1); assert.equal(p2.via, 'upbit');
  await e.close(p2, 'target', 1010);
  assert.equal(J.trades().at(-1).w, 1);
  // 넓힌 신호가 아니면 w 없음
  e.viaW = 0; e.st.pending = null;
  await e.propose({ ...res, market: M('Z'), pick: { ...res.pick, market: M('Z') } });
  if (e.st.pending) await e.approve('승인');
  const pz = e.st.positions.find(p => p.market === M('Z'));
  assert.equal(pz.w, undefined);
});

test('📡 자가 점검: 넓힌 통과 신호 15건↑ 30분 뒤 평균(호가·왕복 비용 뺌) < 0 → 3일 예전 목록 (막힌 신호는 안 셈) · 3일 뒤 그 뒤 신호로 새로', async () => {
  reset();
  const { e, said, calls } = await engine(), now = Date.now(), rt = roundTripPct(e.cfg);
  const g = (i, ret, o = {}) => ({ at: now - (200 - i) * 60e3, kind: i % 2 ? 'binance' : 'upbit', m: M('W' + i), px: 1, ok: true, tags: [], why: [], info: { spread: 0.05 }, ret, w: 1, ...o });
  // 통과 14건 손해 + 막힌 넓힌 신호(크게 손해) 10건 + 넓히지 않은 통과(손해) 10건 → 아직 안 쉼
  S.save('upGate', [...Array.from({ length: 14 }, (_, i) => g(i, 0.1)), ...Array.from({ length: 10 }, (_, i) => g(50 + i, -3, { ok: false, tags: ['noise'] })), ...Array.from({ length: 10 }, (_, i) => g(80 + i, -3, { w: undefined }))]);
  assert.equal(W.wideOff(now, rt), null);
  assert.deepEqual(W.wideStats(undefined, rt), { pass: { n: 14, avg: +(0.1 - 0.05 - rt).toFixed(2) }, block: { n: 10, avg: +(-3 - 0.05 - rt).toFixed(2) }, wait: 0 });
  // 15번째 통과 → 평균 < 0 → 쉼 (저장은 숫자만)
  S.save('upGate', [...upGateLog(), g(100, 0.1)]);
  e.polls = pollsOf(now, { [M('AAA')]: 5e8 });
  e.wideSv = { at: now, list: [{ m: M('AAA'), sp: 0.1, v: 5e8 }], lim: { upbit: 0.25, binance: 0.25 } };
  assert.equal(await e.wideSurvey(now), null);
  assert.equal(e.wideSv, null); assert.equal(calls.orderbook.length, 0);
  const st = S.load('wideOff', {});
  assert.equal(st.n, 15); assert.ok(st.avg < 0); assert.ok(Math.abs(st.until - (now + 3 * 86400e3)) < 5);
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(st)), '짧은 ASCII');
  assert.equal(said.filter(s => /예전 목록/.test(s)).length, 1);
  await e.wideSurvey(now + 60e3);
  assert.equal(said.filter(s => /예전 목록/.test(s)).length, 1, '한 번만 알림');
  upMarkets(e, [M('BTC'), M('AAA')], now);
  assert.deepEqual(e.wideFor('upbit', [M('BTC')], () => true, 60, now).extra, []);
  // 3일 뒤: 다시 넓힘, 그 뒤 신호로만 새로 채점
  const later = now + 3 * 86400e3 + 1;
  assert.equal(W.wideOff(later, rt), null);
  assert.equal(S.load('wideOff', {}).reset, st.until);
  assert.equal(W.wideOff(later + 1, rt), null, '예전 신호는 안 셈');
  // 넓힌 통과 신호가 비용 빼고 플러스면 안 쉼
  S.save('wideOff', {}); S.save('upGate', Array.from({ length: 20 }, (_, i) => g(i, 0.6)));
  assert.equal(W.wideOff(now, rt), null);
});

test('📡 넓힌 쪽 시세가 3번 연속 실패하면 그 소스만 30분 예전 목록 · 예전 감시 요청은 계속', async () => {
  reset();
  const { e, logs } = await engine(); let t = Date.now();
  e.st.watch.coins = [{ m: M('B') }];
  e.wideSv = { at: t, list: [{ m: M('W1'), sp: 0.1, v: 5e8 }], lim: { upbit: 0.25, binance: 0.25 } };
  upMarkets(e, [M('BTC'), M('B'), M('W1')], t);
  const urls = fakeNet({ failW: true });
  for (let i = 0; i < 3; i++) { e.wideSv.at = t; assert.equal(await e.upbitPoll(t), 2, '예전 목록은 받음'); t += 15e3; }
  assert.ok(logs.some(l => /3번 연속 못 받아 30분 예전 목록/.test(l)), logs.join('\n'));
  urls.length = 0; e.wideSv.at = t;
  assert.equal(await e.upbitPoll(t), 2);
  assert.equal(urls.length, 1, '넓힌 코인 요청 안 함');
  assert.ok(e.up.h.at(-1).up[M('B')], '예전 감시는 계속 (업비트 시세 쉼 없음)');
  assert.equal(e.wideNow.upbit.on, false);
  // 예전 목록까지 못 받으면(업비트 전체 장애) 넓힌 탓이 아니라 안 셈
  const b = await engine(); upMarkets(b.e, [M('BTC'), M('B'), M('W1')], t);
  b.e.st.watch.coins = [{ m: M('B') }]; _resetUpbit();
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  for (let i = 0; i < 3; i++) { b.e.wideSv = { at: t, list: [{ m: M('W1'), sp: 0.1, v: 5e8 }], lim: { upbit: 0.25, binance: 0.25 } }; await assert.rejects(b.e.upbitPoll(t + i)); }
  assert.equal(b.e.wideBack?.upbit, undefined);
  // 바이낸스는 따로 (업비트 실패와 무관)
  bnMarkets(e, ['BTC', 'B', 'W1'], t);
  fakeNet();
  assert.equal(await e.binancePoll(t), 3);
  assert.equal(e.wideNow.binance.k, 1);
});

test('📡 ⚙ 끄면 예전과 똑같은 목록·상한 (업비트·바이낸스) · 조사도 안 함 · 켜면 넓힘', async () => {
  reset();
  const { e, calls } = await engine(), now = Date.now();
  const pos = [M('P1')], scan = Array.from({ length: 65 }, (_, i) => M('S' + i)), sur = [M('W1'), M('W2')];
  e.st.positions = pos.map(m => ({ market: m })); e.st.watch.coins = scan.map(m => ({ m }));
  const sv = { at: now, list: sur.map((m, i) => ({ m, sp: 0.1, v: 9e8 - i })), lim: { upbit: 0.25, binance: 0.25 } };
  upMarkets(e, [M('BTC'), ...pos, ...scan, ...sur], now); bnMarkets(e, ['BTC', ...[...pos, ...scan, ...sur].map(m => m.slice(4))], now);
  const urls = fakeNet();
  const run = async () => { urls.length = 0; calls.ticker.length = 0; e.wideSv = { ...sv }; await e.upbitPoll(now); await e.binancePoll(now); return { up: urls.filter(u => u.includes('upbit')).map(u => new URL(u).searchParams.get('markets')), bn: urls.filter(u => u.includes('binance')).length, bt: calls.ticker.map(r => r.length) }; };
  e.cfg.wideWatch = false;
  const off = await run();
  assert.deepEqual(off.up, [[...pos, ...scan, M('BTC')].slice(0, 60).join(',')]);
  assert.equal(off.bn, 1); assert.deepEqual(off.bt, [60, 60]);
  assert.equal(e.wideSet.upbit.size, 0);
  e.polls = pollsOf(now, { [M('W1')]: 9e8 });
  assert.equal(await e.wideSurvey(now), null); assert.equal(calls.orderbook.length, 0);
  e.cfg.wideWatch = true;
  const on = await run();
  assert.equal(on.up.length, 2); assert.equal(on.up[0], off.up[0], '켜도 예전 목록 요청은 그대로');
  assert.deepEqual(on.up[1].split(','), [...scan.slice(59), M('BTC'), ...sur], '상한(60)에 잘렸던 예전 코인 먼저, 그다음 넓힌 코인');
  assert.equal(on.bn, 2);
});

test('📡 엔진 근무: ⚡스캘핑 5분마다 조사 (기다리지 않음) · 회의 중·스윙이면 안 함', async () => {
  reset();
  const { e, calls } = await engine(), now = Date.now();
  e.polls = pollsOf(now, { [M('AAA')]: 5e8 });
  e.lastPoll = now; e.lastBr = now; e.lastNotice = now; e.lastUp = now; e.lastBn = now; e.lastHealth = now; e.lastScore = now; e.lastSurgeCheck = now; e.reviewPolled = now; e.autPolled = now; e.lastShadow = now;
  e.st.lastCycle = now; e.everyMin = () => 15;
  e.pollReflect = async () => {}; e.dueReMeet = async () => null; e.health = async () => {};
  e.ui.render = () => {};
  await e.tick();
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(calls.orderbook, [[M('AAA')]]);
  assert.ok(e.wideSv?.list.length === 1);
  await e.tick(); await new Promise(r => setTimeout(r, 20));
  assert.equal(calls.orderbook.length, 1, '5분에 한 번');
  e.lastWide = 0; e.cfg.style = 'swing';
  await e.tick(); await new Promise(r => setTimeout(r, 20));
  assert.equal(calls.orderbook.length, 1, '스윙이면 안 함');
});

test('📡 호가 조사 요청 나누기: 30개씩 차례로', async () => {
  const seen = []; let open = 0, most = 0;
  const api = { orderbook: async ms => { open++; most = Math.max(most, open); seen.push(ms.length); await new Promise(r => setTimeout(r, 1)); open--; return ms.map(m => ob(m, 0.1)); } };
  const r = await W.surveySpreads(api, Array.from({ length: 75 }, (_, i) => M('C' + i)));
  assert.deepEqual(seen, [30, 30, 15]); assert.equal(most, 1, '한 번에 하나씩');
  assert.equal(Object.keys(r).length, 75);
  assert.deepEqual(W.surveyPick({ [M('A')]: 1e8, [M('B')]: 2e7, [M('C')]: 3e8 }).map(([m]) => m), [M('C'), M('A')]);
  assert.equal(W.surveyPick(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [M('X' + i), 1e8 + i]))).length, WIDE.topN);
});

test('📡 ⚙ 스위치 · 🚧 카드 줄 (자료 없어도 그려짐) · 🧭 카드 한 줄', async () => {
  reset();
  assert.equal(S.DEFAULT_SETTINGS.wideWatch, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /📡 선행 신호 감시 넓히기 \(호가 좁은 코인 전부\)<select name="wideWatch"><option value="true">켬[^<]*<\/option><option value="false">끔 \(예전대로/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.wideWatch\.value = String\(c\.wideWatch !== false\)/);
  assert.match(main, /c\.wideWatch = f\.elements\.wideWatch\.value !== 'false'/);
  const fn = name => { const i = main.indexOf(`function ${name}(`), j = main.indexOf('\nfunction ', i + 10); return main.slice(i, j); };
  const esc = s => String(s ?? '');
  const mk = engine => new Function('engine', 'roundTripPct', 'upGateStats', 'wideOff', 'wideOffWhy', 'WIDE', 'esc', 'J', 'S', 'bnStat', 'bnLine', `${fn('wideLine')}\n${fn('wideTrades')}\nreturn { wideLine, wideTrades };`)(engine, roundTripPct, W.upGateStats, W.wideOff, W.wideOffWhy, WIDE, esc, J, S, bnStat, bnLine);
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  assert.match(mk({ cfg }).wideLine('upbit'), /📡 감시: 아직 시세를 안 받았어요.*넓힌 감시 신호 아직 없음/);
  assert.equal(mk({ cfg }).wideLine('breakout'), '');
  const on = { cfg, wideNow: { upbit: { n: 95, k: 52, lim: 0.25, on: true } } };
  S.save('upGate', [{ at: 1, kind: 'upbit', m: 'KRW-A', ok: true, ret: 0.8, info: { spread: 0.1 }, w: 1 }, { at: 2, kind: 'upbit', m: 'KRW-B', ok: false, ret: -0.2, info: { spread: 0.1 }, w: 1 }]);
  const rt = roundTripPct(cfg);
  // 아래 표와 같은 계산 (30분 뒤 − 호가 · 호가·비용 빼고 남은 비율) — v162 고침: 예전엔 왕복 비용을 한 번 더 빼 같은 카드 안에서 0.18%p 낮게 보였음
  assert.equal(mk(on).wideLine('upbit'), `<p class="note">📡 감시 95개 (넓힘 +52개, 호가 0.25% 이하) · 넓힌 감시 통과 1건 30분 뒤 +0.7% (호가·비용 빼고 남음 100%) · 막음 1건 -0.3% · 아래 표는 예전 목록 신호만</p>`);
  assert.match(mk({ cfg: { ...cfg, upGate: false }, wideNow: on.wideNow }).wideLine('upbit'), /감시 95개 · 🚧 문턱이 꺼져 있어 안 넓힘/);
  assert.match(mk({ cfg, wideNow: { binance: { n: 30, k: 0, lim: null, on: false } } }).wideLine('binance'), /감시 30개 \(넓히기 준비 중/);
  assert.match(mk({ cfg: { ...cfg, wideWatch: false }, wideNow: on.wideNow }).wideLine('upbit'), /감시 95개 · 넓히기 꺼짐/);
  assert.match(mk({ cfg: { ...cfg, binance: false } }).wideLine('binance'), /바이낸스 선행 꺼짐/);
  S.save('wideOff', { until: Date.now() + 3600e3, n: 15, avg: -0.3 });
  assert.match(mk(on).wideLine('upbit'), /⛔ 넓힌 감시 통과 15건 30분 뒤 평균 -0.3% \(호가·비용 뺌\) → .*까지 예전 목록/);
  // 🧭 한 줄
  S.save('journal', [{ at: 'x', market: 'KRW-A', mode: 'live', via: 'upbit', w: 1, pct: 1, pnl: 100 }, { at: 'y', market: 'KRW-B', mode: 'live', via: 'upbit', w: 1, pct: -0.5, pnl: -50 }, { at: 'z', market: 'KRW-C', mode: 'live', via: 'upbit', pct: -2, pnl: -200 }]);
  assert.match(mk(on).wideTrades('live'), /넓힌 감시 신호로 산 거래 2건 · 승률 50% · 평균 \+0.25%/);
  assert.equal(mk(on).wideTrades('dry'), '');
});
