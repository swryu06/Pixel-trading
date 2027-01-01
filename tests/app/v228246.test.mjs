// v228.246 같은 신호 3개 연습 · ML 차등 금액 · 호가창 불균형 · 총자산 대사 (기록·경고만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const L3 = await import('../../app/js/yjlane3.js'), L = await import('../../app/js/yjml.js'), A = await import('../../app/js/assetchk.js'), O = await import('../../app/js/courtopt.js'), TL = await import('../../app/js/techlanes.js'), Z = await import('../../app/js/zlab.js');
const M = 60e3, N = Date.UTC(2026, 11, 28, 3), P = (id, m, via, at = N - 5 * M) => ({ id, market: m, via, mode: 'live', openedAt: at, qty: 1, entry: 100, cost: 100 });

test('같은 신호 3개: 한도에만 걸린 것만 · 3개째까지 · 다른 관문에 걸리면 안 셈 · 실전 상태는 그대로', () => {
  const eng = { cfg: { mode: 'live' }, st: { positions: [P('a', 'KRW-A', 'tk:ema')] }, api: {} }, R = { ob: { 'KRW-B': { bid: 100 } }, B: {} }, s = { id: 'ema', m: 'KRW-B', at: N, e: 100 }, x = (m, i = 'ema') => ['X', i, m, 1, null], s0 = JSON.stringify(eng.st);
  let seen; const ok = v => { seen = v; return ''; }, go = (e, no = ok, q = eng) => L3.l3No(q, {}, R, s, e, N, undefined, no);
  assert.equal(go([]), ''); assert.equal(TL.tkIdOf(seen.openAll()[0].via), null); assert.equal(seen.openAll()[0].market, 'KRW-A'); assert.equal(JSON.stringify(eng.st), s0);
  assert.equal(go([x('C')]), ''); assert.equal(go([x('C'), x('D')]), 'full'); assert.equal(go([x('B', 'st')]), 'held'); assert.equal(go([], () => '호가 모름'), '호가 모름');
  assert.equal(go([], ok, { ...eng, st: { positions: [] } }), 'free');
});
test('같은 신호 3개 고리: 더 샀다면 적고 연습 채점 결과로 채움 · 가상 모드는 안 함', async () => {
  mem.clear(); const q = (m, a) => ({ id: 'ema', v: 'B', m, a, e: 100 }), eng = { cfg: { mode: 'live' }, st: { positions: [P('a', 'KRW-A', 'tk:ema', N - 20e3)] }, api: {}, __tk: { sims: [q('KRW-A', N - 30e3), q('KRW-B', N - 10e3), { ...q('KRW-C', N - 10e3), k: 1 }], ob: {}, B: {} } };
  assert.equal(await L3.l3Tick(eng, N, undefined, () => ''), 'LX'); assert.equal(await L3.l3Tick(eng, N + 5e3, undefined, () => ''), ''); assert.deepEqual(L3.l3Load().rows.map(r => r[2]), ['A', 'B']);
  const log = ['A', 'B'].map((m, i) => TL.rowPack({ i: 'ema', v: 'B', s: 1, f: 1, a: N - (i ? 10e3 : 30e3), m, d: i ? 0.4 : -0.3 })), F = L3.l3Fill(L3.l3Load().rows, log, N + M); assert.deepEqual(F.rows.map(r => r[4]), [-0.3, 0.4]);
  assert.equal(L3.l3Fill([['X', 'ema', 'B', 1, null]], [], N).rows.length, 0); eng.cfg.mode = 'dry'; eng.__l3 = null; assert.equal(await L3.l3Tick(eng, N, undefined, () => ''), '');
});
test('같은 신호 3개 판결: 더 산 것이 좋으면 통과 · 나쁘면 기각 · 적으면 안 함', async () => {
  const r = O.rng(3), mk = (n, d) => Array.from({ length: n }, (_, i) => [i % 2 ? 'X' : 'L', 'ema', 'A', i, +((r() - 0.5) * 0.2 + (i % 2 ? d : 0)).toFixed(3)]), C = { ...O.OPT_CONFIG, boot: 300 };
  assert.equal((await L3.l3Eval(mk(200, 0.3), undefined, C)).j.ok, 1); const bad = await L3.l3Eval(mk(200, -0.3), undefined, C); assert.equal(bad.j.ok, 0); assert.match(bad.j.no.join(), /손해/); assert.equal((await L3.l3Eval(mk(40, 0.3), undefined, C)).j, undefined); assert.match(Z.lane3Html(bad), /기각/); assert.match(Z.lane3Html(null), /모으는 중/);
});
test('ML 차등 금액: 예측 3등분 · 맞으면 통과 · 아무거나면 기각 · 합계 계산', () => {
  const Md = { q1: 0.4, q2: 0.6 }; assert.deepEqual([0.3, 0.4, 0.6].map(p => L.mlTier(Md, p)), [0.7, 1, 1.5]); assert.equal(L.mlTier(Md, null), null); assert.equal(L.mlTier({}, 0.5), null);
  const two = L.mlBet([{ k: 1.5, d: 1 }, { k: 0.7, d: -1 }]); assert.deepEqual([two.flat.tot, two.bet.tot, two.bet.mdd], [0, 80, 70]); assert.equal(two.j, undefined);
  const r = O.rng(7), mk = real => Array.from({ length: 240 }, () => { const k = [0.7, 1, 1.5][Math.floor(r() * 3)]; return { k, d: (r() - 0.45) + (real ? (k - 1) * 1.2 : 0) }; });
  assert.equal(L.mlBet(mk(true)).j.ok, 1); assert.equal(L.mlBet(mk(false)).j.ok, 0); assert.match(Z.mlBetHtml({ res: { z: L.mlBet(mk(false)) } }), /기각/); assert.match(Z.mlBetHtml({}), /모으는 중/);
  const J = Array.from({ length: 60 }, (_, i) => ({ f: { buy: i }, d: i > 30 ? 1 : -1, c: i + 1 })), T = L.mlTrain(J, {}); assert.ok(T.q1 <= T.cut && T.cut <= T.q2);
});
test('호가창 불균형: 5호가 금액 비율 · 산 순간까지의 마지막 호가만 · 원래 응답 그대로', async () => {
  const u = (b, a) => Array.from({ length: 6 }, (_, i) => ({ bid_price: 100, bid_size: i < 5 ? b : 999, ask_price: 100, ask_size: i < 5 ? a : 999 })); assert.equal(L.obRatio(u(3, 2)), 1.5); assert.equal(L.obRatio([]), null);
  assert.equal(L.ML_FEATS.length, 13); L.obNote([{ market: 'KRW-Q', orderbook_units: u(3, 2) }], N - 2e3); L.obNote([{ market: 'KRW-Q', orderbook_units: u(1, 2) }], N + 1e3); assert.equal(L.obAt('KRW-Q', N), 1.5); assert.equal(L.obAt('KRW-Q', N - 5e3), null); assert.equal(L.obAt('KRW-Q', N + 90e3), null);
  const ans = [{ market: 'KRW-W', orderbook_units: u(4, 2) }], api = { orderbook: async () => ans }; assert.equal(L.obWrap(api), true); assert.equal(L.obWrap(api), false); assert.equal(await api.orderbook('KRW-W'), ans); await 0; assert.equal(L.obAt('KRW-W', Date.now()), 2);
  const bad = { orderbook: async () => { throw new Error('끊김'); } }; L.obWrap(bad); await assert.rejects(bad.orderbook('x'), /끊김/); assert.equal(L.mlFeat({ bars: [], btc: [], ticks: [], at: N, ob: 1.5 }).ob, 1.5);
});
const day0 = Date.UTC(2026, 11, 31, 14, 50), B5 = 5 * M; // 한국 23:50
const run = xs => { let S = {}, out = []; xs.forEach(([d, book = 0, hand = 0], i) => { const r = A.acStep(S, { at: day0 + i * B5, d, book, eq: 880000, hand }); S = r.S; out.push(...r.out); }); return { S, out }; };
test('총자산 대사: 자정에만 · 0.3% 이상만 경고 · 큰 변화는 두 번 확인 뒤 입출금 안내 + 기준 새로', () => {
  const ok = run([[884000], [884070], [884020, -300]]); assert.deepEqual(ok.out.map(o => [o.k, o.day, o.bad, o.gap, o.book, o.real]), [['day', '2026-12-31', 0, 20, -300, -280]]);
  const bad = run([[884000], [881000], [881000]]); assert.equal(bad.out[0].bad, 1); assert.match(A.acText(bad.out[0]), /차이 −3,000원 \(총자산의 0\.34% · 기준 0\.3%\)/); assert.equal(bad.S.base, 881000);
  const wd = run([[884000], [584000], [584000], [584010]]); assert.deepEqual(wd.out.map(o => o.k), ['jump', 'day']); assert.equal(wd.out[1].bad, 0); assert.match(A.acText(wd.out[0]), /−300,000원.*입출금하셨나요\?/); assert.ok(Math.abs(wd.out[1].gap) < 20);
  assert.deepEqual(run([[884000], [860000], [884000]]).out.map(o => o.k), ['day'], '한 번 튄 값은 무시'); assert.equal(run([[884000], [834000, 0, 50000], [834000]]).out[0].bad, 0, '직접 산 만큼은 되돌림');
});
test('총자산 대사 측정: 앱이 든 코인만 · 직접 산 코인 값은 안 셈 · 지갑에 모자라면 모자란 대로', () => {
  const ps = [P('a', 'KRW-A', 'desk')], m = (q, b = 5) => A.acMeasure({ wallet: { 'KRW-A': { q }, 'KRW-HAND': { q: b } }, krw: 1000, ps, px: { 'KRW-A': 110 }, book: 10 }); assert.equal(m(1).d, 1100); assert.equal(m(0.5).d, 1045); assert.deepEqual(m(3).oth, { 'KRW-A': 2, 'KRW-HAND': 5 }); assert.equal(m(1, 999).d, 1100);
});
test('총자산 대사 고리: 읽기만 · 주문 중·조회 실패면 건너뜀 · 가상 모드 안 함', async () => {
  mem.clear(); const tg = [], eng = { cfg: { mode: 'live', feePct: 0 }, st: { positions: [P('a', 'KRW-A', 'desk')] }, api: { accounts: async () => acc, ticker: async () => [{ trade_price: 50000 }] }, pxFresh: () => 100, cumOf: () => ({ pnl: -5000 }), broker: { seq: () => 1, busy: () => false } }, s0 = JSON.stringify(eng.st);
  let acc = [{ currency: 'KRW', balance: '870000', locked: '0' }, { currency: 'A', balance: '1', locked: '0' }]; A.acInstall(eng, { tg: t => tg.push(t), timer: false }); assert.equal(A.acTx(), '아직 점검 전');
  assert.equal(await eng.assetCheck(N), 'ok'); acc = [{ currency: 'KRW', balance: '820000', locked: '0' }, { currency: 'A', balance: '1', locked: '0' }, { currency: 'H', balance: '1', locked: '0' }]; assert.equal(await eng.assetCheck(N + B5), 'ok'); assert.equal(await eng.assetCheck(N + 2 * B5), 'ok'); assert.equal(tg.length, 0, '직접 산 것은 알림 없음');
  acc = [{ ...acc[0], balance: '520000' }, ...acc.slice(1)]; await eng.assetCheck(N + 3 * B5); assert.equal(await eng.assetCheck(N + 4 * B5), 'jump'); assert.equal(tg.length, 1); assert.equal(JSON.stringify(eng.st), s0);
  eng.st.orderIntents = [{}]; assert.equal(await eng.assetCheck(N + 5 * B5), 'busy'); eng.st.orderIntents = []; eng.api.accounts = async () => { throw new Error('x'); }; assert.equal(await eng.assetCheck(N + 6 * B5), 'fail'); eng.cfg.mode = 'dry'; assert.equal(await eng.assetCheck(N + 7 * B5), null);
});
test('새 파일: 주문 함수 없음 · sw.js 에 있음', () => {
  const sw = fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'); for (const f of ['yjlane3', 'assetchk', 'yjml']) { const s = fs.readFileSync(new URL(`../../app/js/${f}.js`, import.meta.url), 'utf8'); assert.ok(!/\.buy\w*\(|\.sell\w*\(|\.close\(|cancel|withdraw|llm|claude/i.test(s), f); assert.ok(sw.includes(`'js/${f}.js'`)); }
});
