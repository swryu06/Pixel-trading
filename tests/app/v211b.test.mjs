// ⏱🪤💸 v211B 매도 쪽: 60분 정리 예외 · 올린 손절 5분봉 확인 · 지정가 먼저 매도 (그림자 → 증명 → 실전)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const R = await import('../../app/js/risk.js');
const X = await import('../../app/js/exitx.js');
const B = await import('../../app/js/book.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const cfg = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
const PH = { phase: 'trade' };
const T0 = Date.UTC(2026, 11, 23, 1, 0, 0); // 5분 경계
const reset = () => { mem.clear(); X.xxReset(); };
const scalpPos = (o = {}) => ({ id: 'p1', market: 'KRW-XRP', name: '리플', scalp: true, mode: 'live', entry: 1000, initStop: 990, stop: 1002, target: 1030, openedAt: T0, checked: true, peak: 1010, trailPct: 0.8, ...o });

test('⏱ 60분: 꺼져 있으면 예전 그대로 scalpmax', () => {
  reset();
  assert.equal(R.checkExit(scalpPos(), 1005, PH, cfg, T0 + 60 * 60e3), 'scalpmax');
  assert.equal(R.scalpExit(scalpPos(), 1005, cfg, T0 + 60 * 60e3), 'scalpmax');
});

test('⏱ 60분 예외 (실전 켜짐): 손절선 ≥ 본전선이면 120분까지 추적 · 아니면 정리', () => {
  reset(); R.XL.hold = true;
  try {
    const p = scalpPos();
    assert.equal(R.xhOk(p, cfg), true, '1002 ≥ 1000×1.0018');
    const w = R.scalpExit(p, 1015, cfg, T0 + 61 * 60e3);
    assert.notEqual(w, 'scalpmax');
    assert.ok(p.xh && p.xh.px === 1015, '60분 넘은 때 값 기록 (실전 채점용)');
    assert.equal(w, 'trail', '최고가 1015 → 추적선 올림');
    assert.equal(R.scalpExit(p, 1015, cfg, T0 + 120 * 60e3), 'scalpmax', '120분이면 정리');
    const low = scalpPos({ stop: 1001 });
    assert.equal(R.xhOk(low, cfg), false, '본전선 1001.8 아래');
    assert.equal(R.scalpExit(low, 1010, cfg, T0 + 61 * 60e3), 'scalpmax');
    assert.equal(R.scalpExit(scalpPos({ mode: 'hand' }), 1010, cfg, T0 + 61 * 60e3), 'scalpmax', '직접 주문 아님');
    assert.equal(R.scalpExit(scalpPos({ locked: true }), 1010, cfg, T0 + 61 * 60e3), 'scalpmax', '잠금 아님');
    assert.equal(R.scalpExit(scalpPos(), 1010, { ...cfg, exitHold: 'off' }, T0 + 61 * 60e3), 'scalpmax', '⚙ 끔');
    const hi = scalpPos({ maxMin: 90 });
    assert.notEqual(R.scalpExit(hi, 1010, cfg, T0 + 91 * 60e3), 'scalpmax', '⭐ 90분도 120분까지');
    // 손절은 늘 먼저
    assert.equal(R.checkExit(scalpPos(), 1001, PH, cfg, T0 + 70 * 60e3), 'stop');
  } finally { R.XL.hold = false; }
});

test('🪤 올린 손절: 꺼져 있으면 닿자마자 · 켜지면 5분봉 마감 확인 + 비상선 −0.15%', () => {
  reset();
  assert.equal(R.stopHit(scalpPos(), 1001.9, cfg, T0 + 1000), 'stop', '꺼짐 = 예전');
  R.XL.wick = true;
  try {
    const p = scalpPos();
    assert.equal(R.wcActive(p, cfg), true);
    assert.equal(R.wcHard(p), Math.max(1002 * (1 - 0.0015), 990));
    assert.equal(R.stopHit(p, 1001.5, cfg, T0 + 1000), '', '꼬리: 아직 안 팖');
    assert.equal(p.wc.d0, 1002, '처음 닿은 선');
    assert.equal(R.stopHit(p, 1003, cfg, T0 + 200e3), '', '선 위로');
    assert.equal(R.stopHit(p, 1003, cfg, T0 + 301e3), '', '5분봉이 선 위로 마감 → 안 팖');
    assert.equal(p.wc.wk, 1, '피한 꼬리 1번');
    assert.equal(R.stopHit(p, 1001, cfg, T0 + 400e3), '');
    assert.equal(R.stopHit(p, 1001.2, cfg, T0 + 601e3), 'close', '선 아래 마감 → 팖');
    assert.equal(R.stopHit(scalpPos(), 1000.4, cfg, T0 + 1000), 'hard', '비상선 바로');
    // 처음 손절선 밑으로는 안 내려감
    const near = scalpPos({ stop: 990.5 });
    assert.equal(R.wcHard(near), 990);
    // 대상 아님: 직접 주문 · 잠금 · 처음 손절선 그대로 · ⚙ 끔
    for (const q of [scalpPos({ mode: 'hand' }), scalpPos({ locked: true }), scalpPos({ stop: 990 }), scalpPos({ big4: {} })]) assert.equal(R.wcActive(q, cfg), false);
    assert.equal(R.wcActive(scalpPos(), { ...cfg, wickConfirm: 'off' }), false);
    // 실시간 5분봉 판단도 같은 상태로
    const q = scalpPos(); R.stopHit(q, 1001.5, cfg, T0 + 1000);
    assert.equal(R.fdBarClose(q, Math.floor(T0 / 300e3), 1001.8, 1001, 1003, q.wc), 'close');
  } finally { R.XL.wick = false; }
});

test('🪤 기존 첫 손절 확인(fd)은 그대로', () => {
  reset();
  const p = { entry: 1000, initStop: 990, stop: 990, fd: { s0: 990, hard: 985 } };
  assert.equal(R.stopHit(p, 989, cfg, T0 + 1000), '');
  assert.equal(R.stopHit(p, 984, cfg, T0 + 2000), 'hard');
});

const bars = (arr, t0 = T0) => arr.map(([o, h, l, c], i) => ({ t: t0 + i * 60e3, o, h, l, c }));
test('simHold: 닿음 · 추적 · 끝 · 5분봉 확인', () => {
  const b = bars([[1005, 1020, 1004, 1018], [1018, 1030, 1017, 1028], [1028, 1029, 1010, 1012]]);
  const s = X.simHold(b, { from: T0, until: T0 + 10 * 60e3, stop: 1002, peak: 1005, tr: 1, slip: 0 });
  assert.equal(s.why, 'stop'); assert.ok(Math.abs(s.px - 1030 * 0.99) < 1e-6, '최고 1030 −1%');
  const e = X.simHold(bars([[1005, 1006, 1004, 1005]]), { from: T0, until: T0 + 60e3, stop: 1002, slip: 0 });
  assert.equal(e.why, 'end'); assert.equal(e.px, 1005);
  // 확인: 꼬리(1001)는 견딤 · 5분봉 마감 1001.5 → 팖
  const c = bars([[1003, 1004, 1001, 1003], [1003, 1004, 1002, 1003], [1003, 1004, 1002, 1003], [1003, 1004, 1002, 1003], [1003, 1003, 1001, 1001.5]]);
  const k = X.simHold(c, { from: T0, until: T0 + 30 * 60e3, stop: 1002, init: 990, confirm: true, slip: 0 });
  assert.equal(k.why, 'close'); assert.equal(k.px, 1001.5);
  const h = X.simHold(bars([[1003, 1003, 1000, 1001]]), { from: T0, until: T0 + 30 * 60e3, stop: 1002, init: 990, confirm: true, slip: 0 });
  assert.equal(h.why, 'hard');
  assert.equal(X.simHold([], { from: T0, until: T0 + 1, stop: 1 }), null);
});

test('그림자 줄 → 증명 → 실전 · 실전 합계 − 면 되돌림', () => {
  reset();
  const v = X.xxLoad();
  assert.equal(X.xxProof('h', v, T0).ok, false);
  assert.match(X.xxProof('h', v, T0, { fresh: 1 }).why, /0\/30/);
  for (let i = 0; i < 80; i++) v.h.rows.push({ t: T0 - (80 - i) * 3600e3, diff: 0.3 + (i % 5) * 0.05 });
  const p = X.xxProof('h', v, T0, { fresh: 1 });
  assert.equal(p.ok, true, p.why);
  X.xxSave(v);
  assert.equal(X.xxArm(cfg, X.xxLoad(), T0).hold, true);
  assert.equal(X.xxArm({ ...cfg, exitHold: 'off' }, X.xxLoad(), T0).hold, false, '⚙ 끔');
  for (let i = 0; i < 6; i++) v.h.rows.push({ t: T0 - 1000 + i, live: 1, diff: -0.2 });
  const q = X.xxProof('h', v, T0, { fresh: 1 });
  assert.equal(q.ok, false); assert.match(q.why, /되돌림/);
  // 💸 지정가: 8일 · 50줄 · t ≥ 2
  const L = X.xxLoad(); for (let i = 0; i < 60; i++) L.l.rows.push({ t: T0 - 3 * 86400e3 + i * 1000, diff: 0.05 });
  assert.match(X.xxProof('l', L, T0, { fresh: 1 }).why, /일/);
  R.XL.hold = false;
});

test('📋 현황판 줄: 세 가지 상태 (그림자 n/N)', () => {
  reset();
  const t = X.xxBoardText(cfg, X.xxLoad(), T0);
  assert.match(t, /⏱ 60분 정리 예외: 그림자 0\/30/);
  assert.match(t, /🪤 올린 손절 5분봉 확인: 그림자 0\/30/);
  assert.match(t, /💸 지정가 먼저 매도: 그림자 0\/50 · 8일/);
  assert.match(X.xxBoardText({ limitSell: 'off' }, X.xxLoad(), T0), /💸 지정가 먼저 매도: ⚙ 꺼짐/);
  assert.match(read('app/js/v204.js'), /xxBoardText/);
});

test('엔진 메서드: scalpmax · 올린 손절 거래 → 대기 줄 → 1분봉으로 채점', async () => {
  reset();
  const eng = { cfg, ...X.methods };
  const now = T0 + 60 * 60e3;
  eng.xxClose(scalpPos(), {}, 'scalpmax', { avg: 1008 }, now);
  eng.xxClose(scalpPos({ id: 'p2' }), {}, 'trailstop', { avg: 1001 }, now);
  eng.xxClose(scalpPos({ id: 'p3', stop: 990 }), {}, 'stop', { avg: 989 }, now); // 처음 손절 → 대상 아님
  eng.xxClose(scalpPos({ id: 'p4', mode: 'hand' }), {}, 'scalpmax', { avg: 1008 }, now);
  let v = X.xxLoad();
  assert.equal(v.h.pend.length, 1); assert.equal(v.w.pend.length, 1);
  assert.equal(v.h.pend[0].until, T0 + 120 * 60e3);
  // 1분봉: 올라갔다가 추적 손절
  const raw = []; for (let i = 0; i < 70; i++) { const t = now + i * 60e3, p = 1008 + Math.min(i, 30) * 0.5; raw.push({ candle_date_time_kst: new Date(t + 9 * 3600e3).toISOString().slice(0, 19), opening_price: p, high_price: p + 1, low_price: p - 1, trade_price: p }); }
  eng.api = { candles: async () => raw.slice().reverse().reverse() };
  const g = await eng.xxGrade(T0 + 125 * 60e3);
  assert.ok(g && Number.isFinite(g.diff), '채점됨');
  v = X.xxLoad(); assert.equal(v.h.rows.length, 1); assert.equal(v.h.pend.length, 0);
  // 실전 줄: pos.xh · pos.wc.d0
  eng.xxClose(scalpPos({ xh: { px: 1010 } }), {}, 'trailstop', { avg: 1015 }, now);
  eng.xxClose(scalpPos({ wc: { d0: 1002, p: 'close' } }), {}, 'stop', { avg: 1003 }, now);
  v = X.xxLoad();
  assert.equal(v.h.rows.at(-1).live, 1); assert.equal(v.h.rows.at(-1).diff, 0.5);
  assert.equal(v.w.rows.at(-1).live, 1);
});

test('💸 그림자 지정가: 급하지 않은 매도만 · 체결 · 손절 근처 취소 · 5초 뒤 시장가', () => {
  reset(); B.bookClear();
  assert.equal(X.limitPx(1000, 999), 1000, '1호가 단위 1원: 999 = 매수 1호가 → 매도 1호가');
  assert.equal(X.limitPx(1002, 999), 1001);
  const eng = { cfg, ...X.methods }, t0 = Date.now();
  B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }], t0);
  assert.equal(eng.lsStart(scalpPos(), 'stop', 1000, t0), null, '손절은 안 잼');
  assert.equal(eng.lsStart(scalpPos(), 'scalpmax', 1000, t0), null, '60분 정리는 안 잼');
  const id = eng.lsStart(scalpPos({ stop: 900 }), 'target', 1000, t0);
  assert.ok(id);
  eng.lsAfter(id, { avg: 999 });
  eng.lsSee('KRW-XRP', 1001, 'BID', t0 + 1000); // 지정가 1001 에 시장가 매수 → 체결
  let v = X.xxLoad();
  assert.equal(v.l.rows.length, 1); assert.equal(v.l.rows[0].fill, 1); assert.ok(v.l.rows[0].diff > 0);
  // 손절선 +0.2% 안 → 취소·시장가
  const id2 = eng.lsStart(scalpPos({ id: 'q', stop: 999 }), 'scalptime', 1000, t0);
  eng.lsAfter(id2, { avg: 999.5 });
  eng.lsSee('KRW-XRP', 1000, 'ASK', t0 + 500);
  v = X.xxLoad(); assert.equal(v.l.rows.at(-1).how, 'stop'); assert.equal(v.l.rows.at(-1).fill, 0);
  // 5초 넘으면 그 뒤 체결로 시장가
  const id3 = eng.lsStart(scalpPos({ id: 'r', stop: 900 }), 'partial', 1000, t0);
  eng.lsAfter(id3, { avg: 999 });
  eng.lsSee('KRW-XRP', 1000.5, 'ASK', t0 + 6000);
  v = X.xxLoad(); assert.equal(v.l.rows.at(-1).how, 'late');
  // 호가가 없으면 못 잰 횟수
  B.bookClear(); assert.equal(eng.lsStart(scalpPos(), 'target', 1000, t0), null);
  assert.equal(X.xxLoad().l.nob, 1);
});

test('💸 실전 길 (가짜 api): 지정가 다 팔림 · 일부 → 나머지 시장가 · 손절 근처 바로 취소', async () => {
  const mk = (o = {}) => {
    const log = [];
    const api = {
      async sellLimit(m, p, v) { log.push(['limit', p, v]); return { uuid: 'L1' }; },
      async order(u) { log.push(['order', u]); return o.order(u, log); },
      async cancel(u) { log.push(['cancel', u]); return {}; },
      async sellMarket(m, v) { log.push(['market', v]); return { uuid: 'M1' }; },
    };
    return { api, log };
  };
  const sleep = async () => {}; let clock = 0; const now = () => (clock += 1000);
  // 다 팔림
  let m = mk({ order: () => ({ state: 'done', executed_volume: '10', trades: [{ funds: '10010' }], paid_fee: '4' }) });
  let r = await X.limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 950 }, { sleep, now });
  assert.equal(r.vol, 10); assert.equal(r.lim.L, 1001); assert.equal(m.log.filter(x => x[0] === 'market').length, 0);
  // 5초 동안 일부(4) → 취소 → 나머지 6 시장가
  clock = 0;
  m = mk({ order: (u, log) => u === 'M1' ? { state: 'done', executed_volume: '6', trades: [{ funds: '5994' }], paid_fee: '2' } : log.some(x => x[0] === 'cancel') ? { state: 'cancel', executed_volume: '4', trades: [{ funds: '4004' }], paid_fee: '1' } : { state: 'wait', executed_volume: '4' } });
  r = await X.limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 950 }, { sleep, now, pxNow: () => 1000 });
  assert.equal(r.vol, 10); assert.equal(r.lim.vol, 4); assert.equal(r.mk.vol, 6);
  assert.ok(m.log.findIndex(x => x[0] === 'cancel') < m.log.findIndex(x => x[0] === 'market'), '취소 뒤 시장가');
  // 손절 +0.2% 안 → 바로 취소 (첫 확인에서)
  clock = 0;
  m = mk({ order: (u, log) => u === 'M1' ? { state: 'done', executed_volume: '10', trades: [{ funds: '9960' }] } : log.some(x => x[0] === 'cancel') ? { state: 'cancel', executed_volume: '0' } : { state: 'wait', executed_volume: '0' } });
  r = await X.limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 997 }, { sleep, now, pxNow: () => 998 });
  assert.equal(r.lim.cut, 'stop'); assert.equal(r.mk.vol, 10);
  assert.equal(m.log.filter(x => x[0] === 'order' && x[1] === 'L1').length, 2, '한 번 보고 바로 취소');
  // 취소 확인 못 함 → 결과 모름 (잔고로 맞춤)
  clock = 0;
  m = mk({ order: () => { throw new Error('net'); } });
  await assert.rejects(X.limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999 }, { sleep, now }), e => e.unknown === true);
  // 못 걸면 null → 평소 시장가
  m = mk({}); m.api.sellLimit = async () => { throw Object.assign(new Error('400'), { status: 400 }); };
  assert.equal(await X.limitSellFlow(m.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999 }, { sleep, now, unknownErr: e => !(e.status >= 400 && e.status < 500) }), null);
});

test('💸 broker.sell: 증명 전엔 시장가만 · 손절은 늘 시장가', async () => {
  reset(); B.bookClear();
  const calls = [];
  const api = { async accounts() { return [{ currency: 'XRP', balance: '10' }, { currency: 'KRW', balance: '0' }]; }, async sellMarket(m, v) { calls.push('market'); return { uuid: 'M' }; }, async sellLimit() { calls.push('limit'); return { uuid: 'L' }; }, async order() { return { state: 'done', executed_volume: '10', trades: [{ funds: '10000' }], paid_fee: '4' }; }, async cancel() {} };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05 });
  B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
  const st = { positions: [] };
  await br.sell(st, { id: 'a', market: 'KRW-XRP', qty: 10, mode: 'live', stop: 950 }, 1000, 'target');
  assert.deepEqual(calls, ['market'], '증명 전');
  R.XL.limit = true;
  try {
    calls.length = 0;
    await br.sell(st, { id: 'b', market: 'KRW-XRP', qty: 10, mode: 'live', stop: 950 }, 1000, 'stop');
    assert.deepEqual(calls, ['market'], '손절은 시장가');
    calls.length = 0;
    const f = await br.sell(st, { id: 'c', market: 'KRW-XRP', qty: 10, mode: 'live', stop: 950 }, 1000, 'target');
    assert.equal(calls[0], 'limit'); assert.ok(f.ls && f.qty === 10);
  } finally { R.XL.limit = false; }
});

test('연결: 엔진 · sw · bithumb', () => {
  const e = read('app/js/engine.js');
  assert.match(e, /xxTick/); assert.match(e, /xxClose\?\.\(pos, trade, why, f\)/); assert.match(e, /lsStart/); assert.match(e, /lsSee/); assert.match(e, /wcActive\(pos, this\.cfg\)/);
  assert.match(read('app/sw.js'), /'js\/exitx\.js'/);
  assert.match(read('app/js/bithumb.js'), /sellLimit\(market, price, volume\)/);
});
