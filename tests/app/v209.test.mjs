// 🔧 v209 버그 고침 (A): 오토 모드 매수 횟수 · ✂ 나머지와 ➕ 겹침 · 대기 작전 재확인 busy · 겹친 점검 · ⚡📢 주문 직전 확인 · 안 사진 주문 횟수 · 📵 꺼진 동안 손절 판정
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { Engine } = await import('../../app/js/engine.js');
const { clBuys, CL } = await import('../../app/js/codelane.js');
const RE = await import('../../app/js/reentry.js');
const LS = await import('../../app/js/listing.js');

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
function engine(o = {}) {
  const said = [], buys = [], sold = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, multiJudge: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { buys.push([m, krw]); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; }, sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.close = async (p, why) => { sold.push(why); e.st.positions = e.st.positions.filter(x => x !== p); };
  return { e, said, buys, sold };
}
const autoOn = (e, maxBuys, bought) => { e.st.auto = { on: true, maxBuys, bought, coins: [], minConf: 0 }; };
const pend = (o = {}) => ({ id: 'n' + Math.random(), market: 'KRW-XRP', name: 'x', price: 1000, krw: 50000, stopPct: 1, targetPct: 2, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }], ...o });
const posOf = o => ({ id: 'p' + Math.random(), market: 'KRW-XRP', name: 'x', qty: 10, entry: 1000, cost: 10000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true, ...o });

// ── buy-lanes-1 오토 모드 매수 횟수 ─────────────────────────────────────────
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🤖 오토 모드 매수를 다 쓰면 ⭐·🧾 추가 매수 · 대기 작전 자동 승인도 안 삼 (사람 승인은 그대로)', async () => {
  const { e, buys, said } = engine(); autoOn(e, 1, 1);
  e.st.pending = pend(); await e.approve('자동 승인 (오토 모드)');
  assert.equal(buys.length, 0, said.join('\n')); assert.equal(e.st.positions.length, 0); assert.equal(e.st.auto.bought, 1);
  assert.ok(said.some(t => /오토 모드 매수 1번을 다 씀/.test(t)));
  e.st.pending = pend(); await e.approve('승인'); // 대표님이 직접 승인하면 그대로
  assert.equal(buys.length, 1);
  // 🧾 여러 코인 결재·⭐ 추가 매수도 한도를 셈 (회의 중엔 1등 몫 1)
  const b = engine(); autoOn(b.e, 2, 1);
  assert.match(b.e.mjWhy(['KRW-A']), /오토 모드 매수 2번을 다 씀/);
  assert.equal(b.e.mjWhy([]), '');
  assert.match(b.e.extraWhy('KRW-A', true), /오토 모드 매수 2번을 다 씀/);
  assert.equal(b.e.extraWhy(null, false), '');
});

test('🤖 ➕ 가진 코인 추가 매수도 오토 모드 1번 · 안 산 주문은 셈 안 함', async () => {
  const { e, buys } = engine(); autoOn(e, 3, 0);
  const p = posOf({}); e.st.positions = [p];
  e.st.pending = pend({ topUp: p.id }); await e.approve('자동 승인 (오토 모드)');
  assert.equal(buys.length, 1); assert.equal(e.st.auto.bought, 1);
  e.st.pending = pend({ market: 'KRW-B' }); e.broker.buy = async () => { throw Object.assign(new Error('넓은 호가'), { nofill: true, bookSkip: true }); };
  await e.approve('자동 승인 (오토 모드)'); assert.equal(e.st.auto.bought, 1);
});

test('🤖 🚩 선발대도 오토 모드 매수 1번 (다 썼으면 안 보냄 · 안 사지면 돌려줌)', async () => {
  const mk = () => { const r = engine(); r.e.starOn = () => true; r.e.cfg.chartScalp = 'off'; return r; };
  const pick = { market: 'KRW-SC', name: '선발', tape: { buyPct: 90, paceX: 5 }, ticker: { price: 1000 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.4 } };
  const a = mk(); autoOn(a.e, 2, 0);
  const r = await a.e.scout(pick, 9, 7);
  assert.ok(r?.id, a.said.join('\n')); assert.equal(a.e.st.auto.bought, 1, '선발대를 셈');
  const b = mk(); autoOn(b.e, 1, 1);
  assert.equal(await b.e.scout(pick, 9, 7), null); assert.equal(b.buys.length, 0);
  const c = mk(); autoOn(c.e, 2, 0); c.e.broker.buy = async () => { throw Object.assign(new Error('넓은 호가'), { nofill: true, bookSkip: true }); };
  assert.equal(await c.e.scout(pick, 9, 7), null); assert.equal(c.e.st.auto.bought, 0, '안 사졌으면 돌려줌');
});

// ── buy-lanes-2 ✂ 나머지 vs ➕·🐘 ──────────────────────────────────────────
test('✂ 나머지 매수는 ➕·🐘 가 같은 코인을 사는 중이면 안 삼 · 남의 adding 표시를 안 지움', async () => {
  const { e, buys } = engine();
  const p = posOf({ entry: 1000, cost: 10000, adding: true }); e.st.positions = [p];
  e.equity = () => 1e6; e.cfg.capitalKRW = 1e6; e.cfg.maxPositionPct = 50;
  await e.splitFillNow(Object.assign(p, { split: { rest: 20000, at: 0, stopPct: 1 } }), 1001);
  assert.equal(buys.length, 0); assert.equal(p.adding, true, '➕ 쪽 표시 그대로');
  delete p.adding; (e.dcaBusy = new Set()).add(p.id);
  await e.splitFillNow(Object.assign(p, { split: { rest: 20000, at: 0, stopPct: 1 } }), 1001);
  assert.equal(buys.length, 0);
});

// ── buy-lanes-3 대기 작전 재확인 · 겹친 점검 ────────────────────────────────
test('⏳ 대기 작전 재확인은 남의 회의 중(busy)엔 안 하고 busy 를 풀지 않음 · 대기 확인은 한 번에 하나 · 회의도 안 엶', async () => {
  const { e } = engine();
  e.busy = true; let picked = 0; e.api.candles = async () => { picked++; return []; };
  const w = { market: 'KRW-W', name: 'w', entry: 1000, kind: 'breakout', scalp: true, expiresAt: Date.now() + 60e3, views: {} };
  const out = await e.recheck(w, 1000).catch(() => 'err');
  assert.equal(out, 'busy'); assert.equal(e.busy, true, '남의 회의 busy 그대로'); assert.equal(picked, 0);
  // 대기 확인이 도는 중이면 두 번째는 시세도 안 받음
  e.busy = false; let tk = 0; e.api.ticker = async ms => { tk++; return [].concat(ms).map(market => ({ market, trade_price: '1000' })); };
  e.st.waits = [w]; e.waitIn = true;
  assert.equal(await e.checkWaits(), null); assert.equal(tk, 0); assert.deepEqual(e.st.waits, [w]);
  // 시세를 받는 사이 다른 회의가 시작됨 → 작전은 그대로 두고 다음에
  e.waitIn = false; e.api.ticker = async ms => { e.busy = true; return [].concat(ms).map(market => ({ market, trade_price: '1001' })); };
  assert.equal(await e.checkWaits(), null); assert.deepEqual(e.st.waits, [w]); assert.equal(e.busy, true);
  // 대기 확인이 도는 동안 자동 회의는 안 엶
  e.busy = false; e.waitIn = true; let snap = 0; e.creditWait = () => { snap++; return true; };
  await e.cycle(); assert.equal(snap, 0); assert.equal(e.busy, false);
});

// ── buy-lanes-4 ⚡📢 주문 직전 확인 ───────────────────────────────────────
test('⚡ 빠른 돌파 · 📢📦 코드 매수: 현금을 기다린 사이 다른 길이 사서 보유 한도가 차면 안 삼', async () => {
  const f = engine();
  f.e.block = () => (f.e.st.positions.length >= 1 ? '동시 보유 한도(1개)' : '');
  f.e.broker.cashKRW = async () => { f.e.st.positions.push(posOf({ market: 'KRW-OTHER' })); return 1e6; };
  const r = await f.e.fastBuy({ m: 'KRW-F', valX: 3, up: 1, px: 1000 }, { px: 1000, stopPct: 0.8, targetPct: 1.6, at: Date.now(), m: 'KRW-F' });
  assert.equal(r, null); assert.equal(f.buys.length, 0, f.said.join('\n')); assert.equal(f.e.st.day.trades, 0);
  const c = engine();
  c.e.block = () => (c.e.st.positions.length >= 1 ? '동시 보유 한도(1개)' : '');
  c.e.broker.cashKRW = async () => { c.e.st.positions.push(posOf({ market: 'KRW-OTHER' })); return 1e6; };
  const r2 = await c.e.codeBuy({ m: 'KRW-C', name: 'c', px: 1000, stopPct: 0.8, targetPct: 1.6, via: 'grid', tag: '📦', scalp: false });
  assert.match(String(r2?.no), /동시 보유 한도/); assert.equal(c.buys.length, 0);
  assert.equal(c.e.codeIn, null);
});

// ── buy-lanes-6 안 사진 주문 횟수 ─────────────────────────────────────────
test('🔁🆕 안 사진 코드 매수는 코인별 하루 횟수도 돌려줌 · 📐 코드 매수 줄도 1시간·같은 코인 셈에서 뺌', async () => {
  const { e } = engine();
  e.broker.buy = async () => { throw Object.assign(new Error('넓은 호가'), { nofill: true, bookSkip: true }); };
  const now = Date.now();
  const r = await e.codeBuy({ m: 'KRW-R', name: 'r', px: 1000, stopPct: 0.8, targetPct: 1.6, via: 'reentry', tag: 'reentry' }, now, () => { RE.reBump(e.st, 'KRW-R', now); return () => (RE.reUnbump || (() => {}))(e.st, 'KRW-R', now); });
  assert.ok(r.no); assert.equal(RE.reCount(e.st, 'KRW-R', now), 0, '안 사졌으니 🔁 횟수 그대로');
  LS.lstBump(e.st, 'KRW-L', now); LS.lstUnbump(e.st, 'KRW-L', now); assert.equal(LS.lstCount(e.st, 'KRW-L', now), 0);
  // 📐 코드 매수 clBuyNow
  S.save(CL.buyKey, []);
  const k = engine(); k.e.broker.buy = e.broker.buy;
  const out = await k.e.clBuyNow({ m: 'KRW-K', s: { id: 'bo', ev: 0.5, stopPct: 0.8, targetPct: 1.6 }, name: 'k', px: 1000, sp: 0.1, cf: { v: 60 }, k: { need: 0.2 } }, now);
  assert.equal(out, null); assert.equal(clBuys().filter(x => x.buy).length, 0, '안 산 줄이 횟수 제한에 남지 않음');
});

// ── exits-1 📵 꺼진 동안 손절 판정 ────────────────────────────────────────
test('📵 꺼진 동안: 사기 전·꺼지기 전 꼬리(걸친 1분봉)로 지금 손절선을 판정하지 않음 · 꺼진 뒤 봉은 그대로', async () => {
  const from = Math.floor(Date.now() / 60e3) * 60e3 - 10 * 60e3 + 55e3; // 마지막 점검 10:00:55 쯤
  const mk = lowAfter => {
    const r = engine();
    const p = posOf({ entry: 1000, stop: 1021.76, initStop: 990, openedAt: from - 5e3, checked: true, peak: 1030, maxPx: 1030, trailPct: 0.8, target: 1100 });
    r.e.st.positions = [p];
    r.e.api.candles = async () => [{ candle_date_time_kst: kst(Math.floor(from / 60e3) * 60e3), low_price: 1015, high_price: 1031, trade_price: 1029 }, // 걸친 봉: 꼬리는 사기 전·선 올리기 전
      ...Array.from({ length: 9 }, (_, i) => ({ candle_date_time_kst: kst(Math.floor(from / 60e3) * 60e3 + (i + 1) * 60e3), low_price: i === 4 ? lowAfter : 1028, high_price: 1033, trade_price: 1032 }))];
    return { ...r, p };
  };
  const a = mk(1028);
  await a.e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1034' }]);
  assert.deepEqual(a.sold, [], a.said.join('\n'));
  const b = mk(1020); // 꺼진 뒤 봉이 선 아래 → 팖 · 점검 지난 스캘핑은 추적 손절 이름
  await b.e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1034' }]);
  assert.deepEqual(b.sold, ['trailstop']);
  const c = mk(1028); // 지금 조회 값이 선 아래면 팖
  await c.e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1020' }]);
  assert.equal(c.sold.length, 1);
});

test('📵 오래 꺼짐(15분봉): 걸친 봉은 1분봉으로 꺼진 뒤 부분만 · 못 받으면 예전처럼 걸친 봉 최저가 (손절은 약하게 안 함)', async () => {
  const min = 300, PH = 320e3, s0 = Math.floor((Date.now() - min * 60e3) / 900e3) * 900e3, from = s0 + PH; // 걸친 15분봉 시작 · 🔧 v214 시각 고정: 꺼진 순간을 15분봉 안 5분 20초로 (예전엔 봉 끝 3분 안이면 1분봉 꼬리가 걸친 부분 밖이라 시간 따라 실패)
  const mk = (oneLow, fail = false) => {
    const r = engine();
    r.e.st.positions = [posOf({ entry: 1000, stop: 990, openedAt: from - 3600e3, target: 1100 })];
    r.e.api.candles = async (m, unit, n, to) => {
      if (unit === 15) return Array.from({ length: Math.ceil(min / 15) + 2 }, (_, i) => ({ candle_date_time_kst: kst(s0 + i * 900e3), low_price: i === 0 ? 980 : 995, high_price: 1005, trade_price: 1000 }));
      if (fail) throw new Error('봉 못 받음');
      const end = Date.parse(to + '+09:00');
      return Array.from({ length: n }, (_, i) => ({ candle_date_time_kst: kst(end - (i + 1) * 60e3), low_price: end - (i + 1) * 60e3 >= from + 120e3 && end - (i + 1) * 60e3 < from + 180e3 ? oneLow : 996, high_price: 1000, trade_price: 998 }));
    };
    return r;
  };
  const a = mk(996); // 꺼진 뒤 부분은 손절선 위 → 안 팖 (예전: 걸친 15분봉 최저 980 으로 팖)
  await a.e.catchUp(from, min * 60e3, [{ market: 'KRW-XRP', trade_price: '1000' }]);
  assert.deepEqual(a.sold, [], a.said.join('\n'));
  const b = mk(985); // 꺼진 뒤 1분봉이 선 아래 → 팖
  await b.e.catchUp(from, min * 60e3, [{ market: 'KRW-XRP', trade_price: '1000' }]);
  assert.deepEqual(b.sold, ['stop']);
  const c = mk(996, true); // 1분봉을 못 받으면 예전처럼 (보수적)
  await c.e.catchUp(from, min * 60e3, [{ market: 'KRW-XRP', trade_price: '1000' }]);
  assert.deepEqual(c.sold, ['stop']);
});

// ── v209 다시 고침 (검토 뒤) ─────────────────────────────────
test('📵 걸친 1분봉: 마지막 점검 뒤(꺼진 뒤) 손절선 아래로 빠진 꼬리는 팖 (5초 점검이 그 분에 본 최저가보다 낮음) · 본 최저가 안이면 안 팖', async () => {
  const from = Math.floor(Date.now() / 60e3) * 60e3 - 10 * 60e3 + 20e3, b0 = Math.floor(from / 60e3) * 60e3; // 마지막 점검 그 분 20초
  const mk = seenLo => {
    const r = engine();
    const p = posOf({ entry: 1000, stop: 1021.76, initStop: 990, openedAt: from - 3600e3, checked: true, peak: 1030, maxPx: 1030, trailPct: 0.8, target: 1100, seenLo: { b: b0, lo: seenLo } });
    r.e.st.positions = [p];
    r.e.api.candles = async () => [{ candle_date_time_kst: kst(b0), low_price: 1015, high_price: 1031, trade_price: 1029 },
      ...Array.from({ length: 9 }, (_, i) => ({ candle_date_time_kst: kst(b0 + (i + 1) * 60e3), low_price: 1028, high_price: 1033, trade_price: 1032 }))];
    return r;
  };
  const a = mk(1029); // 그 분에 본 최저 1029 → 1015 꼬리는 꺼진 뒤 → 팖
  await a.e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1034' }]);
  assert.deepEqual(a.sold, ['trailstop'], a.said.join('\n'));
  const b = mk(1015); // 이미 본 꼬리(그때 5초 점검이 판정함) → 다시 안 팖
  await b.e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1034' }]);
  assert.deepEqual(b.sold, []);
});

test('🎯 회의·매수가 도는 중엔 앞당긴 회의를 안 열고 신호(lastEarly·같은 코인 쿨다운)도 안 씀 · 즉시 회의 신호는 줄에', async () => {
  const { e } = engine();
  e.st.lastEarly = 0; e.buyN = 1; let cyc = 0; e.cycle = async () => { cyc++; };
  await e.earlyMeet({ kind: 'instant', focus: [{ market: 'KRW-XRP', name: 'x' }], who: 'SIM', text: '🎯 시험' });
  assert.equal(e.st.lastEarly, 0, '신호 안 씀'); assert.equal(cyc, 0);
  e.buyN = 0; e.waitIn = true;
  await e.earlyMeet({ kind: 'instant', focus: [{ market: 'KRW-XRP', name: 'x' }], who: 'SIM', text: '🎯 시험' });
  assert.equal(e.st.lastEarly, 0); e.waitIn = false;
  if (e.imRun) {
    const now = Date.now(), g = e.imG(now); g.q = null;
    const n0 = JSON.stringify(g.meet || {});
    e.buyN = 1;
    const r = await e.imRun({ src: 'flow', m: 'KRW-XRP', px: 1000, share: 80, volX: 5, v60: 2e7 }, now);
    assert.equal(r, null); assert.equal(g.q?.sig?.m, 'KRW-XRP', '줄에 섬'); assert.equal(JSON.stringify(g.meet || {}), n0, '회의로 안 셈');
    e.buyN = 0;
  }
  await e.earlyMeet({ kind: 'instant', focus: [{ market: 'KRW-XRP', name: 'x' }], who: 'SIM', text: '🎯 시험' });
  assert.ok(e.st.lastEarly > 0); assert.equal(cyc, 1, '한가하면 그대로 엶');
});
