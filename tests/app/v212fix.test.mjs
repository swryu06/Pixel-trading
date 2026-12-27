// 🔧 v212 검사 고침: 낡은 봉 · 코인 증명(들어온 뒤 · 묶음 · 🧪 · t≥2) · 유의 목록 · 구독 순서 · 6v7 날짜 t · 큰 저장소 · 기술 🧪·고정 · 그림자 미끄러짐 · 모의 지정가 · 감사 · 보기만 창 · 버퍼 · 진짜 preBuy
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const X = await import('../../app/js/desktechx.js');
const BK = await import('../../app/js/book.js');
const CS = await import('../../app/js/consensus.js');
const { Broker } = await import('../../app/js/broker.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, inspectPanel: 'auto', ...o.cfg }); // 🔍 v228.103 기본 끔 → 감사 시험은 자동으로 고정
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  if (!o.realBroker) e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ...o.api };
  return { e, said, buys };
}
const rowsOf = (m, n, f, t0 = 1e12, gap = 3600e3) => Array.from({ length: n }, (_, i) => ({ m, t: t0 + i * gap, net: f(i), fill: 1 }));
const prove = (m, t0 = Date.now() - 40 * 3600e3) => S.save(D.DK.key, { rows: rowsOf(m, 30, i => (i % 2 ? 0.6 : 0.1), t0), open: [] });
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };

test('② 코인 성적: 들어온 뒤(since) 줄만 · 30분 안 겹치는 줄은 한 묶음 · 확실히 손해(30묶음↑ · t ≤ −1)일 때만 뺌', () => {
  const bad = rowsOf('A', 40, i => (i % 2 ? 0.2 : -0.5));
  assert.equal(D.coinProof(bad, 'A').live, false);
  assert.equal(D.coinProof(bad, 'A', { st: 'ok' }, bad[15].t).live, true, '고르기 전 줄은 안 씀 → 24묶음 · 아직 성적 쌓기');
  // 5분마다 신호 · 보유 30분 → 겹치는 줄 6개가 한 묶음
  const dense = rowsOf('A', 60, i => (i % 2 ? 0.2 : -0.5), 1e12, 5 * 60e3);
  assert.equal(D.deskClusters(dense).length, 10); assert.equal(D.coinProof(dense, 'A', { st: 'ok' }).live, true, '줄 60개지만 묶음 10개 → 계속');
  assert.equal(D.coinProof([], 'A').live, true, '기록 없어도 바로 실전');
});

test('① 낡은 봉: 1분봉(2분)·추세(6분) 넘으면 안 셈 · 봉을 못 받으면 버림', async () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const { e } = engine(), now = Date.now();
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async () => ({}); e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true }, DAt: now - 7 * 60e3, swing: 996 } };
  { const r0 = e.deskEval('KRW-A', now); assert.ok(r0 === null || r0.loose === 1, '7분 지난 추세 → D 없음 → 원래 규칙으론 안 삼 (🎯 v226.31 셋 중 둘 완화 신호만)'); assert.equal(e.deskL().open.length, 0, '원래 그림자 없음'); }
  e.dkC['KRW-A'].DAt = now - 60e3; e.dkC['KRW-A'].evAt = 0;
  assert.ok(e.deskEval('KRW-A', now), '새 추세면 신호');
  // 봉 받기 실패 → c.m1 · c.D 버림
  e.dkC['KRW-A'].m1 = { vw: 1 }; e.dkBars = {}; e.api.candles = async () => { throw new Error('down'); };
  await e.deskBars(now + 60e3);
  assert.equal(e.dkC['KRW-A'].m1, null); assert.equal(e.dkC['KRW-A'].D, null);
});

test('③ 빗썸 유의: 목록 못 읽으면 고르기 미룸 · 매수 안 함 · 유의 종목 안 삼 · 📌 고정도 확인', async () => {
  mem.clear(); prove('KRW-A');
  // 목록 못 읽음 → 안 삼
  let { e, buys } = engine({ api: { warnings: async () => { throw new Error('x'); } } });
  let r = await e.deskTry('KRW-A', X0); assert.match(String(r.no), /유의 목록을 못 읽음/); assert.equal(buys.length, 0);
  // 새로 유의 지정 → 안 삼
  ({ e, buys } = engine({ api: { warnings: async () => [{ market: 'KRW-A' }] } }));
  r = await e.deskTry('KRW-A', X0); assert.match(String(r.no), /빗썸 유의 종목/); assert.equal(buys.length, 0);
  assert.match(e.codeNo('KRW-A', Date.now(), 'desk'), /유의/, 'codeNo 의 데스크 몫에도');
  // 괜찮으면 삼
  ({ e, buys } = engine()); r = await e.deskTry('KRW-A', X0); assert.ok(r.pos, JSON.stringify(r));
  // 고르기: 목록 못 읽으면 안 고름 (예전 코인 그대로)
  ({ e } = engine({ api: { warnings: async () => null, ticker: async () => [{ market: 'KRW-B', acc_trade_price_24h: 1e12 }] } }));
  e.krwMarkets = async () => ['KRW-B']; e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: 0 };
  assert.equal(await e.deskSelect(Date.now()), null); assert.deepEqual(e.dkS.coins, ['KRW-A']);
  // 📌 고정: 유의 · 목록 모름이면 안 넣음
  ({ e } = engine()); e.dkS = { coins: [], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: 0 };
  assert.deepEqual(e.deskPin('KRW-Z', true), [], '목록 모름');
  e.dkWarn = { at: Date.now(), set: new Set(['KRW-Z']) }; assert.deepEqual(e.deskPin('KRW-Z', true), []);
  e.dkWarn = { at: Date.now(), set: new Set() }; assert.deepEqual(e.deskPin('KRW-Y', true), ['KRW-Y']); assert.ok(e.dkS.since['KRW-Y'] > 0);
});

test('③ 고르기: 빠진 코인 버퍼 지움 · 들어온 때(since) 적음', async () => {
  mem.clear();
  const tk = Array.from({ length: 12 }, (_, i) => ({ market: `KRW-C${i}`, acc_trade_price_24h: 1e10 * (12 - i) }));
  const { e } = engine({ api: { ticker: async () => tk, orderbook: async ms => ms.map(m => ({ market: m, orderbook_units: [{ ask_price: 1000.5, bid_price: 1000 }] })) } });
  e.krwMarkets = async () => tk.map(t => t.market);
  e.dkS = { coins: ['KRW-OLD'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: 0, since: { 'KRW-OLD': 1 } };
  e.dkFl = { 'KRW-OLD': [{ t: 1 }] }; e.dkC = { 'KRW-OLD': {} }; e.dkBk = { 'KRW-OLD': {} }; e.dkBkH = { 'KRW-OLD': [] }; e.dkPx = { 'KRW-OLD': {} };
  const now = Date.now(), pk = await e.deskSelect(now);
  assert.ok(pk && pk.out.includes('KRW-OLD'));
  for (const k of ['dkFl', 'dkC', 'dkBk', 'dkBkH', 'dkPx']) assert.equal(e[k]['KRW-OLD'], undefined, k);
  assert.equal(e.dkS.since['KRW-OLD'], 1); assert.equal(e.dkS.gone['KRW-OLD'], now); assert.equal(e.dkS.since[pk.coins[0]], now); // 🔧 v226.16 빠져도 들어온 때는 남김 (⛔ 기록 유지)
});

test('④ 실시간 구독 순서: 보유 → BTC → 결재·대기 → 데스크 → 후보 · 호가 콜백은 따로 차례로', () => {
  const { e } = engine(); let got = null;
  e.timer = 1; e.rt = { start() {}, stop() {}, want: c => { got = c; } };
  e.st.positions = [{ market: 'KRW-H', qty: 1, entry: 1, stop: 0.9 }]; e.st.pending = { market: 'KRW-P' }; e.st.waits = [{ market: 'KRW-W' }];
  e.deskCodes = () => Array.from({ length: 10 }, (_, i) => `KRW-D${i}`);
  e.liveSync();
  assert.deepEqual(got.slice(0, 5), ['KRW-H', 'KRW-BTC', 'KRW-P', 'KRW-W', 'KRW-D0'], '결재·대기 코인이 호가 앞 10개 안');
  assert.match(read('app/js/engine.js'), /onBook: b => \{ try \{ this\.onRtBook\?\.\(b\); \} catch \{ \/\* 다음 \*\/ \} try \{ this\.deskBook\?\.\(b\)/);
});

test('⑤ 6v7: t 는 날짜 평균으로 · 다시 7명도 t ≥ 1 · 바뀌면 🤝 합의 가점 증명 처음부터', () => {
  // 하루 안 줄이 다 같은 쪽이면 줄 t 는 크지만 날짜 3개뿐 → 날짜 t
  const P = []; for (const [d, s] of [['2026-12-01', -0.02], ['2026-12-02', 0.01], ['2026-12-03', -0.03]]) for (let k = 0; k < 15; k++) P.push({ d, s: s + k * 1e-4 });
  const st = CS.c67Stat(P); assert.equal(st.days, 3); assert.ok(st.t > -2, `날짜 t ${st.t}`);
  assert.equal(CS.c67Step({}, P).change, null, '날짜로 보면 확실하지 않음');
  // 6명 → 7명: 평균 ≥ 0 이어도 t < 1 이면 그대로
  const later = []; for (const [d, s] of [['2026-12-05', 0.02], ['2026-12-06', -0.019], ['2026-12-07', 0.001]]) for (let k = 0; k < 15; k++) later.push({ d, s });
  assert.equal(CS.c67Step({ use: 6, cut: '2026-12-04' }, later).change, null);
  assert.match(read('app/js/tourney.js'), /cb\.g = \{ cut: dayAdd\(today, -1\) \}/);
});

test('⑥ 데스크 기록: 큰 저장소 · 묶어서 30초 · 보기만 창은 안 씀', () => {
  assert.ok(S.IDB_KEYS.includes('deskLog') && S.GUARD_LABEL.deskLog);
  assert.ok(S.RO_SKIP.has('deskLog') && S.RO_SKIP.has('deskSt'));
  mem.clear();
  const { e } = engine(); const v = e.deskL(); v.rows.push({ m: 'A', t: 1, net: 0.1 });
  assert.equal(e.deskLogSave(1e12), true); v.rows.push({ m: 'A', t: 2, net: 0.1 });
  assert.equal(e.deskLogSave(1e12 + 5e3), false, '30초 안은 모음'); assert.equal(D.dkLoad().rows.length, 1);
  assert.equal(e.deskLogSave(1e12 + 31e3), true); assert.equal(D.dkLoad().rows.length, 2);
  e.roOn = true; v.rows.push({ m: 'A', t: 3, net: 0.1 }); assert.equal(e.deskLogSave(1e12 + 99e3, true), false); assert.equal(D.dkLoad().rows.length, 2);
  // 보기만 창 · 쉬는 시간엔 1초 판단도 안 함
  let n = 0; e.deskEval = () => { n++; }; e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: 0 };
  e.deskFast(Date.now()); assert.equal(n, 0);
  e.roOn = false; e.ph = () => ({ phase: 'off' }); e.deskFast(Date.now()); assert.equal(n, 0);
  e.ph = () => ({ phase: 'trade' }); e.deskFast(Date.now()); assert.equal(n, 1);
});

test('⑦ 기술: 🧪 안 됨 · 표본 부족(전체 t<2)이면 안 셈 · 증명 때 목록 고정 · 맞을 확률은 뒤 30%', async () => {
  assert.equal(X.techOk({ s: 0.1, v: 'ok' }), true);
  assert.equal(X.techOk({ s: 0.1, v: 'fail' }), false);
  assert.equal(X.techOk({ s: 0.1, v: 'few', pm: 0.1, pt: 1.2 }), false);
  assert.equal(X.techOk({ s: 0.1, v: 'few', pm: 0.1, pt: 2.5 }), true);
  const pool = X.techPool({ A: { ids: { pv: { n: 50, mean: 0.2, se: 0.05 } } }, B: { ids: { pv: { n: 50, mean: 0.2, se: 0.05 } } } });
  assert.ok(pool.pv.t > 2, JSON.stringify(pool));
  assert.equal(X.techPool({ A: { ids: { pv: { n: 50, mean: 0.2 } } } }).pv.t, null, '표준오차 없는 옛 기록 → 모름');
  const sl = X.techSlim({ ids: { pv: { n: 40, mean: 0.2, se: 0.05, rows: Array.from({ length: 40 }, (_, i) => ({ t: i * 3600e3, net: i < 28 ? 0.5 : -0.3 })) } } });
  assert.equal(sl.pv.v, 'fail');
  // 고정: 처음 본 목록 · 뒤에 기대 + 가 된 기술은 안 들어옴
  mem.clear(); const { e } = engine(), now = Date.now();
  e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: now, tech: { 'KRW-A': { at: now, ids: { pv: { n: 100, mean: 0.3, se: 0.05, v: 'ok' }, tt: { n: 100, mean: -0.3, se: 0.05, v: 'ok' } } } } };
  assert.deepEqual([...e.deskTechLock('KRW-A', now)], ['pv']);
  e.dkS.tech['KRW-A'].ids.tt.mean = 0.5; e.dkTE = null;
  assert.deepEqual([...e.deskTechLock('KRW-A', now + 61e3)], ['pv'], '증명 중엔 안 늘어남');
  const m5 = Math.floor(now / 60e3) - 5, h = id => ({ id, at: m5, strength: 0.5, entry: 100 });
  const ev = { pv: { s: 0.2, v: 'ok' }, tt: { s: 0.2, v: 'ok' } };
  const F = X.barFams([h('pv'), h('tt')], ev, now, 100, new Set(['pv']));
  assert.deepEqual([...F.A, ...F.D, ...F.E].map(x => x.id), ['pv']);
  // 성격 p: 뒤 30% 줄
  const src = read('app/js/desk.js'); assert.match(src, /O = R\.filter\(r => r\.t > cut\)/);
});

test('⑧ 그림자: 시간 청산도 미끄러짐 · 모의 지정가는 매수호가 아래 체결이 있어야 삼', async () => {
  const t0 = 1e12; let d = D.shStep({ at: t0, m: 'A', bid: 100, ask: 100.1, mk: 0, s: 0.5, tg: 1, st: 'wait' }, { px: 99.9, lo: 99.9, now: t0 + 1e3 });
  d = D.shStep(d, { px: 100.2, lo: 100.1, hi: 100.25, now: t0 + 31 * 60e3, rt: 0.2 });
  assert.equal(d.why, 'time'); assert.ok(Math.abs(d.x - 100.2 * 0.999) < 1e-9, String(d.x));
  // 모의 브로커: paperFill 이 false 면 안 삼 (makerMiss · nofill)
  const st = { cash: 1e6 }, b = new Broker({}, { mode: 'dry', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 }, { state: () => st, save: () => {} });
  await assert.rejects(b.buy(st, 'KRW-A', 10000, 100, { maker: { T: 20, skip: true, paperFill: async () => false } }), e => e.makerMiss && e.nofill);
  assert.equal(st.cash, 1e6);
  const f = await b.buy(st, 'KRW-A', 10000, 100, { maker: { T: 20, skip: true, paperFill: async () => true } }); assert.ok(f.qty > 0);
  // 데스크 모의 체결 보기: 매수호가 아래 체결이 찍히면 true · 없으면 시간 끝에 false
  const { e } = engine(); e.dkFl = { 'KRW-A': [] };
  setTimeout(() => e.dkFl['KRW-A'].push({ t: Date.now(), v: 1e5, b: 0, p: 99.9 }), 30);
  assert.equal(await e.deskPaperFill('KRW-A', 100, 2000, 10), true);
  assert.equal(await e.deskPaperFill('KRW-A', 99, 50, 10), false);
});

test('⑨ 감사: 따로 셈 (must 가 다른 감사 표시를 안 풂) · 감사 뒤 값이 0.3% 넘게 움직이면 안 삼', async () => {
  mem.clear(); prove('KRW-A');
  const { e, buys } = engine();
  e.inspDesk = () => ({ v: 'B', pv: 1 }); e.dkPick = { 'KRW-A': { at: Date.now(), pick: {} } };
  e.dkAuN = 1; // 다른 감사가 도는 중
  assert.equal(await e.deskAudit('KRW-A', null, Date.now()), null, '도는 중이면 안 함');
  assert.equal((await e.deskAudit('KRW-A', null, Date.now(), true)).v, 'B', 'must 는 봄');
  assert.equal(e.dkAuN, 1, 'must 가 끝나도 다른 감사 표시는 그대로');
  e.dkAuN = 0;
  // 감사(네트워크)를 기다렸고 값이 움직임 → 안 삼
  const ds = D.dsLoad(); ds.dn = { live: true, at: Date.now() - 86400e3 }; S.save(D.DK.stKey, ds); e.dkS = null;
  e.deskAudit = async () => ({ v: 'B', fetched: true });
  BK.bookPut('KRW-A', [{ bid_price: 1006, ask_price: 1007, bid_size: 1, ask_size: 1 }], Date.now());
  let r = await e.deskTry('KRW-A', X0); assert.match(String(r.no), /값이 움직임/); assert.equal(buys.length, 0);
  BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 1, ask_size: 1 }], Date.now());
  r = await e.deskTry('KRW-A', X0); assert.ok(r.pos, JSON.stringify(r));
});

test('⑭ 진짜 broker.preBuy: 데스크 매수도 호가·벽 관문에서 막힘 (모의 브로커 그대로)', async () => {
  mem.clear(); prove('KRW-A');
  const { e } = engine({ cfg: { mode: 'dry' }, realBroker: true });
  assert.ok(e.broker instanceof Broker && typeof e.broker.preBuy === 'function');
  e.wallGate = async () => '🧱 위 매도벽이라 안 삼';
  const cash0 = e.st.cash, r = await e.deskTry('KRW-A', X0);
  assert.match(String(r.no), /매도벽/); assert.equal(e.st.positions.length, 0); assert.equal(e.st.cash, cash0); assert.equal(e.st.day.desk || 0, 0, '안 산 것은 하루 횟수 돌려줌');
  // 벽이 없으면 같은 길로 삼
  e.wallGate = async () => ''; const r2 = await e.deskTry('KRW-A', X0); assert.ok(r2.pos, JSON.stringify(r2)); assert.equal(e.st.positions[0].via, 'desk');
});
