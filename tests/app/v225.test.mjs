// 🎯 v225 유진 단계별 매수: 지정가 20초 → 새 매수호가 다시 (2번 · 10초) → 조건 맞으면 남은 돈 시장가 · 산 방식 기록 · ⚙ deskEntry
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const BR = await import('../../app/js/broker.js');
const { Broker, MAKER_CANCEL } = BR;
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const DU = await import('../../app/js/deskui.js');
const BK = await import('../../app/js/book.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
MAKER_CANCEL.ms = 1; // 취소 확인 기다림 짧게 (검사만)

// 가짜 빗썸: books = 호가 차례 [{bid, ask}] (마지막 것을 계속) · fills[uuid] = 체결 · log 에 주문
function live({ books, fills = {}, cancelOk = true, krw = 1e6 } = {}) {
  const log = [];
  let bi = 0, li = 0;
  const api = {
    async accounts() { return [{ currency: 'KRW', balance: String(krw) }, { currency: 'A', balance: '0' }]; },
    async orderbook() { const q = books[Math.min(bi++, books.length - 1)]; return [{ orderbook_units: [{ bid_price: q.bid, ask_price: q.ask, bid_size: 1e6, ask_size: 1e6 }] }]; },
    async buyLimit(m, px, vol) { li++; log.push({ t: 'limit', px, vol, krw: px * vol }); return { uuid: `L${li}` }; },
    async buyMarketKRW(m, k) { log.push({ t: 'market', krw: k }); return { uuid: 'M1' }; },
    async order(u) { return { uuid: u, state: cancelOk ? 'cancel' : 'wait', executed_volume: '0' }; },
    async cancel() { log.push({ t: 'cancel' }); },
    async orders() { return []; },
  };
  const br = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0.05, approvalMaxMovePct: 0.7 });
  br._waitFill = async (uuid, tries, ref) => {
    const f = fills[uuid];
    if (typeof f === 'function') return f(log);
    if (f) return { state: 'done', fee: 0, ...f };
    if (uuid === 'M1') { const k = log.findLast(x => x.t === 'market').krw; return { vol: k / 101, funds: k, fee: 0, state: 'done' }; }
    return { vol: 0, funds: 0, fee: 0, state: cancelOk ? 'cancel' : 'wait' };
  };
  return { br, api, log };
}
const step = (o = {}) => ({ T: 20, skip: true, step: { ref: 100, rp: 2, rpT: 10, drift: 0.15, ev: () => '', ...o } });

test('① 지정가 20초에 다 사지면 지정가 (주문 1번 · mk)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }], fills: { L1: { vol: 199.92, funds: 19992 } } });
  const st = { positions: [] };
  const f = await br.buy(st, 'KRW-A', 20000, 100, { maker: step() });
  assert.equal(f.mk.ent, 'mk'); assert.equal(log.filter(x => x.t === 'limit').length, 1); assert.equal(log.filter(x => x.t === 'market').length, 0);
  assert.equal((st.orderIntents || []).length, 0);
});

test('② 안 사지면 취소 확인 → 새 매수호가에 다시 (재호가 · rp)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }, { bid: 100.05, ask: 100.1 }], fills: { L2: { vol: 199.8, funds: 19990 } } });
  const f = await br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step() });
  const L = log.filter(x => x.t === 'limit');
  assert.equal(f.mk.ent, 'rp'); assert.equal(L.length, 2); assert.equal(L[1].px, 100.05, '새 매수호가');
});

test('③ 2번 다시 걸어도 안 사지면: 매도호가 ≤ 신호×1.0015 · 기대 통과 → 남은 돈 시장가 (mt)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }, { bid: 100.05, ask: 100.1 }, { bid: 100.05, ask: 100.1 }, { bid: 100.05, ask: 100.12 }] });
  let seenAsk = 0;
  const f = await br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step({ ev: a => { seenAsk = a; return ''; } }) });
  assert.equal(f.mk.ent, 'mt'); assert.equal(log.filter(x => x.t === 'limit').length, 3, '처음 + 다시 2번');
  assert.deepEqual(log.filter(x => x.t === 'market').map(x => x.krw), [20000]); assert.equal(seenAsk, 100.12, '지금 매도호가로 기대 다시 셈');
});

test('④ 값이 신호보다 0.15% 넘게 오르면 다시 안 걸고 시장가도 안 삼 (안 산 것 · nofill)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }, { bid: 100.2, ask: 100.3 }] });
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-A', 20000, 100, { maker: step() }), e => e.nofill && e.makerMiss && /올라/.test(e.message));
  assert.equal(log.filter(x => x.t === 'limit').length, 1); assert.equal(log.filter(x => x.t === 'market').length, 0);
  assert.equal((st.orderIntents || []).length, 0);
});

test('⑤ 다시 센 기대가 모자라면 시장가 안 삼', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }] });
  await assert.rejects(br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step({ ev: () => '다시 센 기대 0.1% < 0.3%' }) }), e => e.makerMiss && /기대/.test(e.message));
  assert.equal(log.filter(x => x.t === 'market').length, 0);
  // 주문 직전 재확인(v222)이 막아도 시장가 안 삼
  const z = live({ books: [{ bid: 100, ask: 100.1 }] });
  let n = 0; z.br.preOrder = () => (++n >= 5 ? '서킷 브레이커 매수 중단 단계' : '');
  await assert.rejects(z.br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step() }), e => e.nofill && e.bookSkip);
  assert.equal(z.log.filter(x => x.t === 'market').length, 0);
});

test('⑥ 조금 사지면 남은 돈만 계속 (다시 거는 양 · 시장가 금액 = 남은 돈 · 합계 ≤ 정한 금액)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }, { bid: 100, ask: 100.1 }], fills: { L1: { vol: 80, funds: 8000, fee: 3.2, state: 'cancel' } } });
  const f = await br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step() });
  const L = log.filter(x => x.t === 'limit'), M = log.filter(x => x.t === 'market');
  assert.ok(L[1].krw < 12000 && L[1].krw > 11900, `남은 돈만 다시 (${L[1].krw})`);
  assert.equal(M.length, 1); assert.equal(M[0].krw, Math.floor(20000 - 8003.2));
  assert.ok(f.cost <= 20000 + 1e-6, `${f.cost}`); assert.equal(f.mk.ent, 'mt'); assert.equal(f.mk.qty, 80);
});

test('⑦ 취소가 확인 안 되면 더 안 삼 (다시 걸기·시장가 없음 · 잔고로 맞춤 · 두 번 안 삼)', async () => {
  const { br, log } = live({ books: [{ bid: 100, ask: 100.1 }], cancelOk: false });
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-A', 20000, 100, { maker: step() }), e => /사지지 않았/.test(e.message));
  assert.equal(log.filter(x => x.t === 'limit').length, 1); assert.equal(log.filter(x => x.t === 'market').length, 0);
  // 잔고가 늘었으면(늦게 사짐) 그만큼만 보유로 · 남은 돈은 안 삼
  const z = live({ books: [{ bid: 100, ask: 100.1 }], cancelOk: false });
  let k = 0; z.api.accounts = async () => (k++ ? [{ currency: 'KRW', balance: String(1e6 - 10004) }, { currency: 'A', balance: '100' }] : [{ currency: 'KRW', balance: '1000000' }, { currency: 'A', balance: '0' }]);
  const f = await z.br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: step() });
  assert.equal(f.recon, true); assert.equal(f.qty, 100); assert.equal(z.log.filter(x => x.t === 'market').length, 0);
});

test('⑧ 모의: 그림자 체결 규칙으로 단계마다 (지정가 · 재호가 · 시장가 · 안 삼)', async () => {
  const cfg = { mode: 'dry', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };
  const run = async (fills, bk, ev = () => '') => {
    const br = new Broker({}, cfg); let i = 0; const asked = [];
    const mk = { ...step({ ev }), paperFill: async (bid, ms) => { asked.push([bid, ms]); return !!fills[i++]; }, book: () => bk };
    return { r: await br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: mk }).catch(e => e), asked };
  };
  let x = await run([1], { bid: 100, ask: 100.1 }); assert.equal(x.r.mk.ent, 'mk'); assert.deepEqual(x.asked, [[100, 20000]]);
  x = await run([0, 1], { bid: 100.05, ask: 100.1 }); assert.equal(x.r.mk.ent, 'rp'); assert.deepEqual(x.asked[1], [100.05, 10000]); assert.ok(Math.abs(x.r.avg - 100.05 * 1.0005) < 1e-9);
  x = await run([0, 0, 0], { bid: 100.05, ask: 100.1 }); assert.equal(x.r.mk.ent, 'mt'); assert.ok(Math.abs(x.r.avg - 100.1 * 1.0005) < 1e-9);
  x = await run([0, 0, 0], { bid: 100.05, ask: 100.1 }, () => '기대 모자람'); assert.ok(x.r.makerMiss && x.r.nofill);
  x = await run([0], { bid: 100.3, ask: 100.4 }); assert.ok(x.r.makerMiss); assert.equal(x.asked.length, 1, '값이 오르면 다시 안 걸음');
  // 예전 방식(maker): paperFill() 만
  const br = new Broker({}, cfg);
  await assert.rejects(br.buy({ positions: [] }, 'KRW-A', 20000, 100, { maker: { T: 20, skip: true, paperFill: async () => false } }), e => e.makerMiss);
});

test('⑨ 기대 다시 세기: 손절은 구조 자리 · 목표는 같은 값 · 손절 폭 상한 · 보유 손절·목표', () => {
  const o = { entry: 100, stopPct: 0.6, tg: 1.5, rt: 0.2, need: 0.3, cap: 1.2 };
  const a = D.stepEv({ ...o, ask: 100 }), b = D.stepEv({ ...o, ask: 100.15 });
  assert.equal(a.s, 0.6); assert.equal(a.tg, 1.5);
  assert.ok(b.s > 0.74 && b.s < 0.76, `${b.s}`); assert.ok(b.tg > 1.34 && b.tg < 1.36); assert.ok(b.en < a.en, '비싸게 사면 기대 ↓');
  assert.match(D.stepEv({ ...o, need: 5, ask: 100.1 }).no, /기대/);
  assert.match(D.stepEv({ ...o, stopPct: 1.15, ask: 100.15 }).no, /손절 폭/, '상한을 넘는 손절은 안 함');
  const rb = D.entRebase({ avg: 100.15, mk: { ent: 'mt' } }, { entry: 100, stopPct: 0.6, tg: 1.5, cap: 1.2 });
  assert.equal(rb.stop, 99.4); assert.equal(rb.initStop, 99.4); assert.ok(Math.abs(rb.target - 101.5) < 1e-9);
  assert.deepEqual(D.entRebase({ avg: 100, mk: { ent: 'mk' } }, { entry: 100, stopPct: 0.6, tg: 1.5 }), {}, '신호 값에 샀으면 그대로');
  const cap = D.entRebase({ avg: 100.15, mk: { ent: 'rp' } }, { entry: 100, stopPct: 1.2, tg: 1.5, cap: 1.2 });
  assert.ok(Math.abs(cap.stop - 100.15 * 0.988) < 1e-9, '손절 폭은 상한 안');
});

// 엔진: deskTry → codeBuy → broker (v212 검사와 같은 틀)
function engine(o = {}) {
  const buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: o.buy || (async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; }) };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, buys };
}
const X = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, rt: 0.2, need: 0.3, cap: 1.2, mkt: false, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };

test('⑩ ⚙ deskEntry: 기본 step (단계별 계획) · maker = 예전 · 보유에 산 방식 · 비싸면 손절·목표는 신호 값', async () => {
  mem.clear(); BK.bookClear?.();
  S.save(D.DK.key, { rows: Array.from({ length: 30 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 3600e3, net: 0.5, fill: 1, win: 1 })), open: [] }); // 이 코인 그림자 성적 좋음
  let { e, buys } = engine();
  await e.deskTry('KRW-A', X);
  const mk = buys[0].plan.maker;
  assert.equal(mk.T, 20); assert.equal(mk.skip, true); assert.equal(mk.step.ref, 1000); assert.equal(mk.step.rp, 2); assert.equal(mk.step.rpT, 10); assert.equal(mk.step.drift, 0.15);
  assert.equal(typeof mk.paperFill, 'function'); assert.equal(typeof mk.book, 'function');
  assert.equal(mk.step.ev(1000), '', '신호 값이면 기대 그대로 통과'); assert.match(mk.step.ev(1012), /목표/, '목표 값을 넘으면 안 삼'); assert.match(mk.step.ev(1000.5), /^$|기대/);
  ({ e, buys } = engine({ cfg: { deskEntry: 'maker' } }));
  await e.deskTry('KRW-A', X);
  assert.equal(buys[0].plan.maker.step, undefined, '예전: 지정가 20초만'); assert.equal(buys[0].plan.maker.skip, true);
  // 보유: dk.ent · 비싸게(mt) 샀으면 손절 = 신호 때 구조 자리
  ({ e } = engine({ buy: async (st, m, krw) => ({ qty: krw / 1001.2, avg: 1001.2, cost: krw, fee: 0, mk: { ent: 'mt' } }) }));
  const r = await e.deskTry('KRW-A', X);
  assert.equal(r.pos.dk.ent, 'mt'); assert.ok(Math.abs(r.pos.stop - 994) < 1e-9, `${r.pos.stop}`); assert.ok(Math.abs(r.pos.target - 1012) < 1e-9); assert.equal(r.pos.initStop, r.pos.stop);
  // 안 사지면 이유를 셈 (오늘 miss)
  ({ e } = engine({ buy: async () => { throw Object.assign(new Error('🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.3% 올라 다시 안 걸음)'), { nofill: true, makerMiss: true }); } }));
  const hits = []; e.fnLaneHit = (...a) => hits.push(a);
  const q = await e.deskTry('KRW-A', X);
  assert.ok(q.miss); assert.equal(Object.values(e.deskS().days).reduce((a, d) => a + (d.miss || 0), 0), 1);
  assert.ok(hits.some(h => h[2] === '값이 신호보다 0.3% 올라 다시 안 걸음'), JSON.stringify(hits));
});

test('⑪ 산 방식별 성적 (지정가 · 재호가 · 시장가 따라 사기) · 카드 표', () => {
  const t = (ent, pct, mode = 'live') => ({ via: 'desk', market: 'KRW-A', mode, pct, pnl: pct * 100, at: new Date().toISOString(), dk: { ent } });
  const tr = [t('mk', 1), t('mk', -0.5), t('rp', 0.4), t('mt', -0.3), t('mt', 0.8), t('mt', 0.2), t('mk', 9, 'dry'), { via: 'desk', mode: 'live', pct: 5, pnl: 1, at: new Date().toISOString() }];
  const s = Object.fromEntries(D.entStats(tr, 'live').map(x => [x.k, x]));
  assert.equal(s.mk.n, 2); assert.equal(s.mk.win, 0.5); assert.equal(s.mk.sum, 0.5);
  assert.equal(s.rp.n, 1); assert.equal(s.mt.n, 3); assert.equal(s.mt.sum, 0.7); assert.ok(Math.abs(s.mt.win - 2 / 3) < 1e-9);
  const h = DU.deskCardHtml({ cfg: { mode: 'live' }, trades: tr });
  assert.match(h, /지정가/); assert.match(h, /재호가/); assert.match(h, /시장가 따라 사기/); assert.match(h, /단계별/);
  assert.match(DU.deskCardHtml({ cfg: { mode: 'live', deskEntry: 'maker' }, trades: tr }), /예전/);
});

test('⑫ 설정 · 화면 · 거래 기록 · 캐시', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskEntry, 'step');
  assert.equal(D.deskEntryOf({}), 'step'); assert.equal(D.deskEntryOf({ deskEntry: 'maker' }), 'maker'); assert.equal(D.deskEntryOf({ deskEntry: 'x' }), 'step');
  assert.match(read('app/index.html'), /name="deskEntry"/);
  assert.match(read('app/js/main.js'), /c\.deskEntry = /);
  assert.match(read('app/js/engine.js'), /trade\.dk = \{ ent: pos\.dk\.ent \}/);
  const sw = read('app/sw.js');
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js'))) assert.ok(sw.includes(`'js/${f}'`), f);
  // 손절·관문은 그대로: 다른 길(hunt)은 단계별 안 씀
  assert.doesNotMatch(read('app/js/hunt.js'), /step:/);
});
