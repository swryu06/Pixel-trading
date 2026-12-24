// 🔧 v213 검사 고침: 🔥 늦은 추격 다시 · ⚡ G 는 증명된 줄과 같은 신호만 · 🌒 후보 줄은 매도호가로만 · 실전 B·C 는 데스크만 평균 > 0
//  · 🔥 급등 전체 성적 관문 · 묶음 유지 · 열린 줄 상한 따로 · 만료 자리 거름 · 🧱 급등 크기 안 키움 · pool 없을 때 · 실시간 끔
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const P = await import('../../app/js/deskplus.js');
const BK = await import('../../app/js/book.js');
const L = await import('../../app/js/leadlane.js');
const { DX } = await import('../../app/js/desktechx.js');
const HN = await import('../../app/js/hunt.js'); // 🔥 v219 급등은 하준
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const K = i => `KRW-C${String(i).padStart(2, '0')}`;

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const ds0 = (o = {}) => ({ coins: Array.from({ length: 10 }, (_, i) => K(i)), pins: [], prof: {}, cand: [], days: {}, selAt: Date.now(), hist: [], since: {}, ...o });
const X = { name: '에이치', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, D: 1, F: 1 }, en: 0.4 };
// 1분 시세 70개 · KRW-H 는 fn(k) 값
function polls(now, fn) {
  const out = []; let acc = 0;
  for (let k = 70; k >= 0; k--) { const [v, px] = fn(k); acc += v; out.push({ at: now - k * 60e3, acc: { 'KRW-H': acc }, px: { 'KRW-H': px } }); }
  return out;
}

test('1 🔥 늦은 추격: 살 때마다 다시 (10분 +3% · 30분 +5% · 넣은 뒤 +5%) · 값 모르면 안 삼', async () => {
  const h = { m: 'KRW-H', at: 0, px0: 1000 };
  assert.equal(P.hotChase(h, { r10: 1, r30: 2 }, 1020), '');
  assert.match(P.hotChase(h, { r10: 4, r30: 4 }, 1020), /10분 \+4%/);
  assert.match(P.hotChase(h, { r10: 1, r30: 6 }, 1020), /30분 \+6%/);
  assert.match(P.hotChase(h, { r10: 0, r30: 0 }, 1150), /넣은 뒤 \+15%/, '천천히 +15% 올라도 막음');
  assert.match(P.hotChase({ m: 'KRW-H' }, null, 1000), /값 모름/);
  assert.match(P.hotChase(h, null, 0), /지금 값 모름/);
  mem.clear(); S.save('journal', []);
  const now = Date.now(), { e, buys } = engine();
  e.dkS = ds0(); e.huS = { ...HN.huLoad(), mig: 1, hot: [{ m: 'KRW-H', at: now - 30 * 60e3, base: 1e7, x: 5, lowAt: 0, px0: 1000 }] }; e.dkWarn = { at: now, set: new Set() };
  e.polls = polls(now, k => [2e7, k < 10 ? 1000 * (1 + 0.06 * (10 - k) / 10) : 1000]); // 10분 +6%
  e.prices = { 'KRW-H': 1060 }; e.pxAt = { 'KRW-H': { at: now } };
  assert.match(e.huntNo('KRW-H', now), /늦은 추격/); // 🔥 v219 하준이 살 때마다 다시
  const r = await e.huntTry('KRW-H', { name: 'H', why: 'x', ask: 1060, last: 1060, sp: 0.05, stopPct: 0.6, tg: 1.5, en: 0.5 }, now); assert.match(String(r.no), /늦은 추격/); assert.equal(buys.length, 0);
  assert.match(String((await e.deskTry('KRW-H', X, now)).no), /전담 코인 아님/, '데스크는 급등 코인을 안 삼');
  assert.match(read('app/js/hunt.js'), /const ch = hotChase\(h, s, px\); if \(ch\) return ch;/);
  assert.ok(P.hotStats(e.polls, now)['KRW-H'].px > 1050, '시세에 값도');
});

test('2 ⚡ G: leadScan 거르기를 통과해 적힌 줄(30초 안)만 · auto 에서 증명되면 실제로 deskTry 까지', () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 100, ask_size: 300 }], Date.now());
  const { e } = engine(), now = Date.now(), calls = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, since: { 'KRW-A': now - 1 } };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 100, ask_size: 300 }], at: now } };
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true }, DAt: now, swing: 996 } };
  const T0 = Date.parse('2026-12-01T00:00:00Z'), proven = Array.from({ length: 60 }, (_, i) => ({ at: T0 + i * 3 * 3600e3, m: 'KRW-Z', net: 0.35 + (i % 4) * 0.1 - 0.15 }));
  S.save(L.LD.key, [...proven, { at: now - 3e3, m: 'KRW-A', src: 'u', mv: 1.5, bt: 0.1, gap: 1.2, px: 1001, dp: 5e7, krw: 1e5 }]);
  e.deskTry = async (m, x) => { calls.push([m, x]); return {}; };
  const r = e.deskEval('KRW-A', now); assert.ok(r?.live, 'auto · 증명된 G'); assert.equal(r.f.G, true);
  assert.equal(calls.length, 1, 'deskTry 불림'); assert.equal(calls[0][0], 'KRW-A');
  assert.ok(!/leadSigs/.test(read('app/js/deskplus.js').replace(/\/\/.*$/gm, '')), '데스크가 따로 leadSigs 를 안 씀');
});

test('3 🌒 후보 줄은 신선한 매도호가로만 · 실전 B·C 는 합친 증명 + 데스크만 평균 > 0', () => {
  mem.clear();
  const { e } = engine(), now = Date.now(), m = 'KRW-C20';
  e.dkS = ds0({ pool: [m] }); e.dkFx = new Set([m]);
  const f = []; for (let i = 0; i < 40; i++) f.push({ t: now - 9 * 60e3 + i * 10e3, v: 1e5, b: i % 2, p: 1000 });
  f.push({ t: now - 60e3, v: 3e7, b: 1, p: 1000 }); for (let i = 0; i < 4; i++) f.push({ t: now - 50e3 + i * 10e3, v: 2e5, b: 1, p: 1001 });
  e.dkFl = { [m]: f };
  e.deskFlow(m, now, 0, true); assert.equal((e.deskL().topen || []).length, 0, '매도호가 없으면 후보 줄 없음');
  assert.ok(e.dkC[m].Fsh.length >= 1, '신호는 봄');
  // 데스크 코인은 예전대로 (체결가)
  e.dkFl[K(0)] = f; e.deskFlow(K(0), now, 0); assert.ok((e.deskL().topen || []).some(s => s.m === K(0) && s.dk === 1));
  // 실전 표: 후보 줄로 증명돼도 데스크만 평균 ≤ 0 이면 안 열림
  const pos = i => 0.3 + (i % 5) * 0.05, rows = [...Array.from({ length: 50 }, (_, i) => ({ t: i * 3600e3, id: 'cv', net: pos(i), dk: 0 })), ...Array.from({ length: 5 }, (_, i) => ({ t: (60 + i) * 3600e3, id: 'cv', net: -0.05, dk: 1 }))];
  assert.equal(P.flowLiveDk(rows).has('cv'), false);
  assert.match(P.flowChip(rows), /🟡 데스크만 평균 ≤ 0/);
  rows.push(...Array.from({ length: 5 }, (_, i) => ({ t: (70 + i) * 3600e3, id: 'cv', net: 0.4, dk: 1 })));
  assert.equal(P.flowLiveDk(rows).has('cv'), true);
  assert.match(read('app/js/desk.js'), /flowLiveDk\(v\.trows/);
});

test('4 🔥 급등 전체 성적 관문 (v219 하준): 실전 최근 6번(3번↑) 합계 < 0 · 산 그림자 10줄↑ 평균 ≤ 0 → 안 넣음·안 삼', async () => {
  const tr = (pct, via = 'hunt') => ({ via, ...(via === 'desk' ? { hot: 1 } : {}), market: 'KRW-Q', pct, mode: 'live', at: new Date(Date.now() - 3600e3).toISOString() });
  assert.equal(HN.huntGate([tr(-1), tr(0.5)], [], 'live'), '', '2번은 아직');
  assert.match(HN.huntGate([tr(-1), tr(0.5), tr(0.2)], [], 'live'), /합계 -0\.3%/);
  assert.match(HN.huntGate([tr(-1, 'desk'), tr(0.5), tr(0.2)], [], 'live'), /합계 -0\.3%/, '예전 데스크 🔥 거래도 셈');
  assert.equal(HN.huntGate([tr(-1), tr(0.5), tr(0.2), { ...tr(-5), via: 'desk' }], [], 'live').length > 0, true, '정규 데스크 거래는 안 셈');
  assert.equal(HN.huntGate([tr(-1), tr(0.5), tr(0.2)], [], 'paper'), '', '모드 따로');
  const sh = n => Array.from({ length: 10 }, () => ({ ok: 1, net: n }));
  assert.match(HN.huntGate([], sh(-0.01)), /그림자 10줄/); assert.equal(HN.huntGate([], sh(0.1)), '');
  assert.equal(HN.huntGate([], sh(-0.5).map(r => ({ ...r, ok: 0 }))), '', '안 산 그림자는 관문에 안 씀 (기준 고르기용)');
  mem.clear(); S.save('journal', [tr(-1), tr(-1), tr(0.5)]);
  const { e, buys } = engine(), now = 1.8e12;
  e.dkS = ds0(); e.dkWarn = { at: now, set: new Set() };
  e.api.orderbook = async ms => ms.map(m => ({ market: m, orderbook_units: [{ ask_price: 1000.5, bid_price: 1000, ask_size: 1, bid_size: 1 }] }));
  e.polls = polls(now, k => (k < 10 ? [1e8, 1000 * (1 + 0.01 * (10 - k) / 10)] : [2e7, 1000]));
  const r = await e.huntScan(now); assert.deepEqual(r.ins, [], '급등 성적 나쁨 → 안 넣음');
  S.save('journal', []); e.huScanAt = 0; const r2 = await e.huntScan(now + 1); assert.deepEqual(r2.ins, ['KRW-H']); assert.equal(e.huntS().hot[0].px0, 1010, '넣을 때 값');
  S.save('journal', [tr(-1), tr(-1), tr(0.5)]);
  const n = Date.now(); e.huntS().hot[0].at = n - 60e3; e.prices = { 'KRW-H': 1010 }; e.pxAt = { 'KRW-H': { at: n } }; e.dkWarn.at = n;
  assert.match(e.huntNo('KRW-H', n), /급등 실전|쉼/); assert.equal(buys.length, 0);
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.hot\) trade\.hot = 1;/);
});

test('5·11 🌒 묶음: 자리 수가 바뀌어도 유지 (늘면 뒤에 붙고 줄면 끝에서만 빠짐) · 열린 후보는 자리의 절반까지', () => {
  const pool = Array.from({ length: 30 }, (_, i) => K(i)), desk = pool.slice(0, 10), t0 = 15 * 60e3 * 1234;
  for (const t of [t0, t0 + 15 * 60e3, t0 + 7 * 15 * 60e3]) {
    const a6 = P.flowBatch(pool, desk, 6, t), a7 = P.flowBatch(pool, desk, 7, t), a3 = P.flowBatch(pool, desk, 3, t);
    assert.deepEqual(a7.slice(0, 6), a6, '6→7 에 6개 다 남음'); assert.deepEqual(a3, a6.slice(0, 3), '줄면 끝에서만');
  }
  const a = P.flowBatch(pool, desk, 6, t0), b = P.flowBatch(pool, desk, 6, t0 + 15 * 60e3);
  assert.equal(a.filter(m => b.includes(m)).length, 3, '15분마다 3개씩만 바뀜');
  const keep = pool.slice(10, 20), c = P.flowBatch(pool, desk, 6, t0, keep);
  assert.equal(c.filter(m => keep.includes(m)).length >= 3, true); assert.deepEqual(c.slice(0, 3), keep.slice(0, 3), '열린 후보는 3자리만 고정');
  const c2 = P.flowBatch(pool, desk, 6, t0 + 4 * 15 * 60e3, keep); assert.ok(c2.slice(3).some(m => !keep.slice(0, 3).includes(m)), '나머지는 돔');
});

test('6 열린 기술 그림자 줄 상한: 데스크 80 · 후보 40 따로 (넘치면 후보부터 · 데스크 줄은 안 밀림)', () => {
  const rows = [...Array.from({ length: 70 }, (_, i) => ({ at: i, dk: 1 })), ...Array.from({ length: 60 }, (_, i) => ({ at: 100 + i, dk: 0 }))];
  const t = P.topenTrim(rows); assert.equal(t.filter(r => r.dk === 1).length, 70); assert.equal(t.filter(r => r.dk === 0).length, P.DP.candOpen);
  assert.equal(t.find(r => r.dk === 0).at, 120, '오래된 후보부터 버림');
  const t2 = P.topenTrim([...Array.from({ length: 90 }, (_, i) => ({ at: i })), { at: 200, dk: 0 }]); assert.equal(t2.length, DX.ftOpen + 1); assert.equal(t2[0].at, 10);
  mem.clear(); const v = D.dkSave({ rows: [], open: [], topen: rows }); assert.equal(v.topen.filter(r => r.dk === 1).length, 70, '저장도 같은 상한');
});

test('7·9·10 만료 🔥 자리 거름 · v212 상태(pool 없음)면 고른 후보로 · 실시간 끄면 후보 조회 멈춤', () => {
  mem.clear();
  const { e } = engine(), now = Date.now();
  e.dkS = ds0(); e.huS = { ...HN.huLoad(), mig: 1, hot: [{ m: 'KRW-OLD', at: now - 3 * 3600e3 - 1, base: 1, x: 5 }, { m: 'KRW-NEW', at: now - 60e3, base: 1, x: 5 }] };
  assert.deepEqual(e.huntHot(now).map(h => h.m), ['KRW-NEW'], '3시간 지난 자리는 바로 거름 (🔥 v219 하준)');
  assert.ok(!e.deskAll().includes('KRW-NEW'), '데스크는 급등 코인 안 봄');
  e.dkS = ds0({ cand: Array.from({ length: 15 }, (_, i) => ({ m: K(i), s: 1 })) }); delete e.dkS.pool;
  const b = e.deskFlowCodes(4, now); assert.equal(b.length, 4); assert.ok(b.every(m => !e.dkS.coins.includes(m)), '고른 후보(데스크 밖)로 채움');
  e.timer = 1; e.cfg.realtimeWs = 'off'; let stopped = 0; e.rt = { stop() { stopped++; }, start() {}, want() {} }; e.dkFx = new Set(['KRW-C11']);
  e.liveSync(); assert.equal(e.dkFx.size, 0); assert.ok(stopped >= 1);
});

test('8 🧱 급등 매수(🔥 v219 하준)는 벽으로 크기 안 키움 (noUp) · 늘 ×0.5 · 정규 데스크 코인은 그대로', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now(), hot = { m: 'KRW-H', at: now - 60e3, base: 1e7, x: 5, lowAt: 0, px0: 1000 };
  let { e, buys } = engine(); e.dkS = ds0(); e.huS = { ...HN.huLoad(), mig: 1, hot: [hot] }; e.prices = { 'KRW-H': 1000 }; e.pxAt = { 'KRW-H': { at: now } }; e.dkWarn = { at: now, set: new Set() };
  const r = await e.huntTry('KRW-H', { name: 'H', why: 'x', ask: 1000, last: 1000, sp: 0.05, stopPct: 0.6, tg: 1.5, en: 0.5 }, now); assert.ok(r.pos, JSON.stringify(r)); assert.equal(buys[0].plan.noUp, 1); assert.equal(r.pos.via, 'hunt');
  ({ e, buys } = engine()); e.dkS = ds0(); await e.deskTry(K(0), X, now); assert.equal(buys[0].plan.noUp, undefined);
  assert.match(read('app/js/wall.js'), /if \(!d\.tight \|\| !live \|\| plan\?\.noUp\) return '';/);
  assert.match(read('app/js/book.js'), /wallGate\(market, krw, [^)]*plan \|\| \{\}\)/);
});
