// 🎯 v213 유진 강화: 🌒 후보 30개 체결·호가 기술 그림자 (구독 상한 · 후보는 안 삼) · 🔥 급등 자리 2개 (넣기·빼기·쉼·×0.5) · ⚡ 선행 신호 가족 G (증명 뒤만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const P = await import('../../app/js/deskplus.js');
const DU = await import('../../app/js/deskui.js');
const BK = await import('../../app/js/book.js');
const L = await import('../../app/js/leadlane.js');
const { RT } = await import('../../app/js/realtime.js');
const { DT_SHADOW } = await import('../../app/js/desktech.js');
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

// ── ① 🌒 후보 그림자 ──────────────────────────────────────────────────────
test('🌒 후보 묶음: 데스크·BTC 뺌 · 남은 자리만 · 그림자 열린 후보 먼저 · 15분마다 돌림', () => {
  const pool = ['KRW-BTC', ...Array.from({ length: 30 }, (_, i) => K(i))], desk = Array.from({ length: 10 }, (_, i) => K(i)), t0 = 15 * 60e3 * 1000;
  assert.deepEqual(P.flowBatch(pool, desk, 0, t0), [], '자리 0 → 없음');
  const a = P.flowBatch(pool, desk, 7, t0);
  assert.equal(a.length, 7); assert.ok(a.every(m => !desk.includes(m) && m !== 'KRW-BTC'));
  assert.deepEqual(P.flowBatch(pool, desk, 7, t0 + 60e3), a, '15분 안엔 그대로');
  const b = P.flowBatch(pool, desk, 7, t0 + 15 * 60e3);
  assert.notDeepEqual(b, a, '15분 뒤 다음 묶음');
  const seen = new Set(); for (let k = 0; k < 5; k++) for (const m of P.flowBatch(pool, desk, 7, t0 + k * 15 * 60e3)) seen.add(m);
  assert.equal(seen.size, 19, '15분마다 3개씩 밀림 (75분에 7+3×4)');
  for (let k = 5; k < 12; k++) for (const m of P.flowBatch(pool, desk, 7, t0 + k * 15 * 60e3)) seen.add(m);
  assert.equal(seen.size, 20, '결국 후보 20개를 다 봄');
  const c = P.flowBatch(pool, desk, 3, t0, [K(29)]); assert.equal(c.length, 3); assert.equal(c.includes(K(29)), true);
  const c4 = P.flowBatch(pool, desk, 4, t0, [K(29)]); assert.equal(c4[0], K(29), '그림자 열린 후보 먼저');
  assert.equal(P.flowBatch(pool, desk, 50, t0).length, 20, '후보보다 자리가 많으면 후보 다');
});

test('🌒 실시간 구독: 보유 → BTC → 결재·대기 → 데스크 → 회의 후보 다음 남은 자리에만 · 30개 상한', () => {
  mem.clear();
  const { e } = engine(); let got = null;
  e.timer = 1; e.rt = { start() {}, stop() {}, want(c) { got = c; } };
  e.dkS = ds0({ pool: Array.from({ length: 30 }, (_, i) => K(i)) });
  e.st.positions = [{ market: 'KRW-H1', via: 'x' }, { market: 'KRW-H2', via: 'x' }];
  e.st.waits = [{ market: 'KRW-W1' }];
  e.st.watch = { coins: Array.from({ length: 10 }, (_, i) => ({ m: `KRW-M${i}` })) };
  e.liveSync();
  assert.equal(got.length, RT.maxCodes, '30개 꽉');
  assert.deepEqual(got.slice(0, 3), ['KRW-H1', 'KRW-H2', 'KRW-BTC']);
  assert.ok(got.slice(3, 14).includes('KRW-W1') && got.slice(3, 14).includes(K(0)), '결재·대기·데스크 다음');
  assert.ok(got.slice(14, 24).every(m => /^KRW-M/.test(m)), '회의 후보 다음');
  const ex = got.slice(24); assert.equal(ex.length, 6); assert.ok(ex.every(m => e.dkFx.has(m) && !e.deskAll().includes(m)), '남은 6자리에 후보');
  // 회의 후보가 자리를 다 쓰면 후보 그림자는 0
  e.st.watch = { coins: Array.from({ length: 30 }, (_, i) => ({ m: `KRW-M${i}` })) };
  e.liveSync(); assert.equal(got.length, RT.maxCodes); assert.equal(e.dkFx.size, 0); assert.ok(!got.some(m => /KRW-C(1[0-9]|2[0-9])/.test(m)));
  // 데스크 꺼짐 → 후보 없음
  e.st.watch = { coins: [] }; e.cfg.deskMode = 'off'; e.liveSync(); assert.equal(e.dkFx.size, 0);
});

test('🌒 후보는 기록만: 체결 기술 그림자 줄 dk 0 · 가족·주문 없음 · deskTry 막음 · 1초에 4코인 · 빠진 후보 기록 지움', async () => {
  mem.clear();
  const { e, buys } = engine(), now = Date.now(), m = 'KRW-C20';
  e.dkS = ds0({ pool: [m, 'KRW-C21'] }); e.dkFx = new Set([m]);
  // 🐋 고래 매수: 10분 작은 체결 + 60초 전 3천만 원 매수 + 뒤 매수
  const f = []; for (let i = 0; i < 40; i++) f.push({ t: now - 9 * 60e3 + i * 10e3, v: 1e5, b: i % 2, p: 1000 });
  f.push({ t: now - 60e3, v: 3e7, b: 1, p: 1000 }); for (let i = 0; i < 4; i++) f.push({ t: now - 50e3 + i * 10e3, v: 2e5, b: 1, p: 1001 });
  e.dkFl = { [m]: f };
  // 메시지마다는 넣기만 (후보도)
  e.deskSee({ market: m, price: 1001, vol: 1, ab: 'BID', at: now - 1e3 }, now); assert.equal(e.dkFl[m].length, 46);
  e.deskSee({ market: 'KRW-ZZ', price: 1, vol: 1, ab: 'BID' }, now); assert.equal(e.dkFl['KRW-ZZ'], undefined, '데스크·후보 아닌 코인은 안 넣음');
  const r = e.deskFlow(m, now, 1001, true);
  assert.deepEqual(r, [], '후보는 가족 표 없음');
  const op = (e.deskL().topen || []).filter(s => s.m === m);
  assert.ok(op.length >= 1, JSON.stringify(e.dkC[m])); assert.ok(op.every(s => s.dk === 0 && s.ask === 1001), '후보 줄 dk 0 · 매도호가로'); assert.equal(e.dkC[m].F, undefined);
  // 후보는 절대 안 삼
  const no = await e.deskTry(m, { name: 'x', why: 'x', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, f: { A: 1, B: 1, F: 1 }, en: 0.4 });
  assert.match(String(no.no), /전담 코인 아님/); assert.equal(buys.length, 0);
  // 1초에 4코인씩
  const calls = []; e.dkFx = new Set(Array.from({ length: 10 }, (_, i) => `KRW-F${i}`)); e.deskFlow = (mm, t, a, cand) => { calls.push([mm, cand]); return []; }; e.dkFxBkAt = now;
  e.deskFxTick(now); assert.equal(calls.length, 4); assert.ok(calls.every(c => c[1] === true));
  e.deskFxTick(now + 1e3); assert.equal(new Set(calls.map(c => c[0])).size, 8, '다음 4코인');
  // 빠진 후보 기록 지움
  e.dkFx = new Set([m]); e.dkFl = { [m]: f, 'KRW-C21': [] }; e.dkBkH = { [m]: [] }; e.dkS.pool = ['KRW-C21'];
  e.deskFlowCodes(1, now); assert.ok(e.dkFx.has('KRW-C21')); assert.ok(e.dkFl[m], '빠진 후보 기록은 10분 유예'); assert.ok(e.dkFl['KRW-C21']);
  e.deskFlowCodes(1, now + 11 * 60e3); assert.equal(e.dkFl[m], undefined); assert.equal(e.dkBkH[m], undefined); assert.ok(e.dkFl['KRW-C21']);
});

test('🌒 후보 그림자 걸음: 시세 낡으면 안 걸음 · 끝난 줄은 dk 태그 · 증명은 합쳐서 · 카드에 데스크 줄 수·데스크만 평균', () => {
  mem.clear();
  const { e } = engine(), now = Date.now();
  e.dkS = ds0(); e.prices = { 'KRW-Q': 1000 }; e.pxAt = { 'KRW-Q': { at: now - 120e3 } };
  e.dkL = { rows: [], open: [], topen: [{ at: now - 60e3, m: 'KRW-Q', id: 'wp', bid: 1000, ask: 1000, mk: 1, s: 0.5, tg: 1, rt: 0.2, st: 'wait', dk: 0 }] };
  e.deskFast(now); assert.equal(e.dkL.topen[0].st, 'wait', '1분 넘게 낡은 후보 시세 → 걸음 안 함');
  e.pxAt['KRW-Q'] = { at: now }; e.deskFast(now + 1e3); assert.equal(e.dkL.topen[0].st, 'open');
  e.prices['KRW-Q'] = 990; e.pxAt['KRW-Q'] = { at: now + 2e3 }; e.deskFast(now + 2e3);
  assert.equal(e.dkL.topen.length, 0); assert.equal(e.dkL.trows.length, 1); assert.equal(e.dkL.trows[0].dk, 0);
  // 증명 · 나눔
  const rows = [...Array.from({ length: 30 }, (_, i) => ({ t: i, id: 'cv', net: 0.2, dk: 0 })), ...Array.from({ length: 12 }, (_, i) => ({ t: 100 + i, id: 'cv', net: -0.1 })), { t: 1, id: 'cv', net: 0.1, dk: 1 }];
  const s = P.flowSplit(rows, 'cv'); assert.equal(s.n, 43); assert.equal(s.nd, 13, 'dk 없는 옛 줄 = 데스크'); assert.equal(s.nc, 30); assert.equal(s.md, +((-1.2 + 0.1) / 13).toFixed(3));
  const chip = P.flowChip(rows); assert.match(chip, /🧮 40\/40 \(데스크 13 · 데스크만 -0\.085%\)/); assert.equal(DT_SHADOW.length, 5);
});

// ── ② 🔥 급등 자리 ────────────────────────────────────────────────────────
// 1분 시세 70개: 보통 코인 30개 · KRW-H 마지막 10분 5배 (+1%) · USDT·유의·추격(+6%)·얇은 코인 같이 급등
function polls(now, o = {}) {
  const coins = { ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`KRW-N${i}`, () => [2e7, 1000]])), ...o };
  const acc = {}, out = [];
  for (let k = 70; k >= 0; k--) {
    const at = now - k * 60e3, p = { at, acc: {}, px: {} };
    for (const [m, fn] of Object.entries(coins)) { const [v, px] = fn(k); acc[m] = (acc[m] || 0) + v; p.acc[m] = acc[m]; p.px[m] = px; }
    out.push(p);
  }
  return out;
}
const burst = (base, x, pxUp) => k => (k < 10 ? [base * x, 1000 * (1 + pxUp / 100 * (10 - k) / 10)] : [base, 1000]);

test('🔥 급등 찾기: 10분 거래대금 제 평소 3배↑ · 상위 50 · 값 오름 · 늦은 추격 거름 · 스테이블·유의·쉬는 코인 뺌', () => {
  const now = 1.8e12, pl = polls(now, { 'KRW-H': burst(2e7, 5, 1), 'KRW-USDT': burst(2e7, 6, 0.5), 'KRW-WARN': burst(2e7, 6, 1), 'KRW-CH': burst(2e7, 6, 6), 'KRW-DN': burst(2e7, 6, -1), 'KRW-SLOW': burst(2e7, 2, 1) });
  const st = P.hotStats(pl, now);
  assert.ok(st['KRW-H'].x >= 4.9 && st['KRW-H'].x <= 5.1, String(st['KRW-H'].x)); assert.ok(st['KRW-H'].r10 > 0.8);
  assert.equal(st['KRW-N0'].x, 1);
  const pick = P.hotPick(st, { coins: [], now, warnNo: m => (m === 'KRW-WARN' ? '빗썸 유의 종목' : '') }).map(s => s.m);
  assert.deepEqual(pick, ['KRW-H'], pick.join());
  assert.deepEqual(P.hotPick(st, { coins: ['KRW-H'], now }).map(s => s.m).filter(m => m === 'KRW-H'), [], '정규 코인은 안 넣음');
  assert.equal(P.hotPick(st, { cool: { 'KRW-H': now + 60e3 }, now }).some(s => s.m === 'KRW-H'), false, '쉬는 중');
  assert.equal(P.hotPick(st, { now, warnNo: () => '빗썸 유의 목록을 못 읽음' }).length, 0, '유의 목록 못 읽으면 안 넣음');
  // 상위 50 밖이면 안 넣음
  const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`KRW-B${i}`, () => [1e9, 1000]]));
  assert.equal(P.hotPick(P.hotStats(polls(now, { ...many, 'KRW-H': burst(2e7, 5, 1) }), now), { now }).length, 0, '상위 50 밖');
  assert.equal(P.hotStats(pl.slice(0, 2), now), null, '기록 부족');
});

test('🔥 급등 자리 빼기: 30분 동안 1.5배 아래 · 3시간 · 유의 · 정규로 뽑힘', () => {
  const now = 1.8e12, st = { 'KRW-H': { rate: 1e7, base: 1e7 } }, h = { m: 'KRW-H', at: now - 60e3, base: 1e7, x: 5, lowAt: 0 };
  let r = P.hotPrune([h], st, now); assert.equal(r.keep.length, 1); assert.equal(r.keep[0].lowAt, now, '식기 시작');
  r = P.hotPrune(r.keep, st, now + 29 * 60e3); assert.equal(r.keep.length, 1);
  r = P.hotPrune(r.keep, st, now + 30 * 60e3); assert.equal(r.drop[0].why.includes('급등 식음'), true); assert.equal(r.drop[0].cool, true);
  r = P.hotPrune([{ ...h, lowAt: now - 10 * 60e3 }], { 'KRW-H': { rate: 2e7 } }, now); assert.equal(r.keep[0].lowAt, 0, '다시 1.5배↑ → 식기 처음부터');
  r = P.hotPrune([{ ...h, at: now - 3 * 3600e3 }], { 'KRW-H': { rate: 9e7 } }, now); assert.match(r.drop[0].why, /3시간/);
  r = P.hotPrune([h], st, now, { warned: () => true }); assert.match(r.drop[0].why, /유의/);
  r = P.hotPrune([h], st, now, { coins: ['KRW-H'] }); assert.equal(r.drop[0].cool, false, '정규로 뽑힘 → 쉼 없음');
  assert.equal(P.hotLeft(h, now), 179);
});

test('🔥 엔진: 1분마다 넣기(호가 차이 확인) → 식으면 빼기 → 2시간 쉼 · 최대 2개 · 저장 · 실시간 구독에 들어감', async () => {
  mem.clear();
  const { e, said } = engine(); let now = 1.8e12;
  e.dkS = ds0(); e.dkWarn = { at: now, set: new Set() };
  const sp = { 'KRW-H': 0.05, 'KRW-H2': 0.05, 'KRW-H3': 0.05, 'KRW-WIDE': 0.5 };
  e.api.orderbook = async ms => ms.map(m => ({ market: m, orderbook_units: [{ ask_price: 1000 * (1 + sp[m] / 100), bid_price: 1000, ask_size: 1, bid_size: 1 }] }));
  e.polls = polls(now, { 'KRW-H': burst(2e7, 6, 1), 'KRW-H2': burst(2e7, 5, 1), 'KRW-H3': burst(2e7, 4, 1), 'KRW-WIDE': burst(2e7, 9, 1) });
  // 유의 목록을 못 읽으면 안 넣음 (닫힘)
  e.dkWarn = null; await e.deskHotTick(now); assert.equal((e.dkS.hot || []).length, 0);
  e.dkWarn = { at: now, set: new Set() }; now += 60e3; e.polls = polls(now, { 'KRW-H': burst(2e7, 6, 1), 'KRW-H2': burst(2e7, 5, 1), 'KRW-H3': burst(2e7, 4, 1), 'KRW-WIDE': burst(2e7, 9, 1) }); e.dkWarn.at = now;
  const r = await e.deskHotTick(now);
  assert.deepEqual(r.ins, ['KRW-H', 'KRW-H2'], '호가 차이 넓은 코인 뺌 · 최대 2개');
  assert.deepEqual(e.deskAll().slice(-2), ['KRW-H', 'KRW-H2']); assert.ok(e.deskIsHot('KRW-H'));
  assert.equal(D.dsLoad().hot.length, 2, '저장'); assert.equal(e.dkS.since['KRW-H'], now, '증명은 들어온 뒤 줄로만');
  assert.ok(said.some(s => /🔥 .*급등 자리에 넣음/.test(s)));
  assert.ok(e.deskCodes().includes('KRW-H'), '데스크 구독 목록에');
  assert.equal(await e.deskHotTick(now + 10e3), null, '1분에 한 번');
  // 식음: 보통 거래대금 31분 → 빼고 2시간 쉼
  const calm = { 'KRW-H': () => [2e7, 1010], 'KRW-H2': burst(2e7, 5, 1) };
  now += 60e3; e.polls = polls(now, calm); e.dkWarn.at = now; await e.deskHotTick(now);
  assert.ok(e.dkS.hot.find(h => h.m === 'KRW-H').lowAt > 0);
  now += 31 * 60e3; e.polls = polls(now, calm); e.dkWarn.at = now; const r2 = await e.deskHotTick(now);
  assert.ok(r2.out.includes('KRW-H')); assert.ok(e.dkS.hotCool['KRW-H'] > now + 119 * 60e3); assert.equal(e.dkS.since['KRW-H'], undefined);
  // 다시 터져도 2시간 안엔 안 넣음
  now += 60e3; e.polls = polls(now, { 'KRW-H': burst(2e7, 8, 1) }); e.dkWarn.at = now; const r3 = await e.deskHotTick(now);
  assert.ok(!r3.ins.includes('KRW-H'), '쉬는 중');
  now += 2 * 3600e3; e.polls = polls(now, { 'KRW-H': burst(2e7, 8, 1) }); e.dkWarn.at = now; const r4 = await e.deskHotTick(now);
  assert.ok(r4.ins.includes('KRW-H'), '2시간 뒤 다시');
});

test('🔥 급등 자리 매수: 같은 관문 · 늘 ×0.5 (졸업 없음) · 데스크 동시 보유 3개에 같이 셈 · 정규 코인은 성적 좋으면 ×1', async () => {
  mem.clear();
  const X = { name: '에이치', why: 'VWAP 눌림 + 매수벽', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };
  const good = m => Array.from({ length: 20 }, (_, i) => ({ via: 'desk', market: m, pct: 0.5, pnl: 100, mode: 'live', at: new Date(Date.now() - (30 - i) * 3600e3).toISOString() }));
  S.save('journal', [...good('KRW-H'), ...good(K(0))]);
  const hotDs = () => ds0({ hot: [{ m: 'KRW-H', at: Date.now() - 60e3, base: 1e7, x: 5, lowAt: 0, px0: 990 }] });
  const px = e => { e.prices = { 'KRW-H': 1000 }; e.pxAt = { 'KRW-H': { at: Date.now() } }; };
  let { e, buys } = engine(); e.dkS = hotDs(); px(e);
  const r = await e.deskTry('KRW-H', X); assert.ok(r.pos, JSON.stringify(r)); const hk = buys[0].krw;
  assert.match(r.pos.thesis || '', /전담 데스크/);
  ({ e, buys } = engine()); e.dkS = hotDs();
  await e.deskTry(K(0), X); assert.ok(buys[0].krw > hk * 1.5, `정규 ×1 ${buys[0].krw} vs 🔥 ${hk}`);
  // 동시 보유 3개에 같이 셈
  ({ e, buys } = engine()); e.dkS = hotDs(); px(e); e.st.positions = [0, 1, 2].map(i => ({ market: K(i), via: 'desk', qty: 1, entry: 1, stop: 0.9 }));
  assert.match(String((await e.deskTry('KRW-H', X)).no), /보유는 3개까지/); assert.equal(buys.length, 0);
  // 쉼·관문 그대로
  ({ e, buys } = engine()); e.dkS = hotDs(); px(e); e.block = () => '하루 손실 한도'; assert.match(String((await e.deskTry('KRW-H', X)).no), /하루 손실 한도/);
  S.save('journal', [{ via: 'desk', market: 'KRW-H', pct: -0.6, pnl: -300, mode: 'live', at: new Date(Date.now() - 60e3).toISOString() }]);
  ({ e, buys } = engine()); e.dkS = hotDs(); px(e); assert.match(String((await e.deskTry('KRW-H', X)).no), /15분/);
  S.save('journal', []);
  ({ e, buys } = engine()); e.dkS = hotDs(); px(e); e.dkWarn = null; e.api.warnings = async () => null; assert.match(String((await e.deskTry('KRW-H', X)).no), /유의 목록/);
});

// ── ③ ⚡ 선행 신호 가족 G ─────────────────────────────────────────────────
const T0 = Date.parse('2026-12-01T00:00:00Z');
const proven = () => Array.from({ length: 60 }, (_, i) => ({ at: T0 + i * 3 * 3600e3, m: 'KRW-Z', net: 0.35 + (i % 4) * 0.1 - 0.15 }));
const leadH = (m, now) => Array.from({ length: 6 }, (_, i) => ({ at: now - (5 - i) * 30e3, up: { [m]: i < 5 ? 1000 : 1015 }, bt: { [m]: i < 5 ? 1000 : 1001 } }));

test('⚡ 합의 규칙: G 는 가족 하나 · 흐름 자리(B·C)도 채움 · 나머지 규칙(A·E · D·E · F)은 그대로', () => {
  assert.equal(D.deskConf({ A: 1, D: 1, F: 1 }).ok, false);
  assert.equal(D.deskConf({ A: 1, D: 1, F: 1, G: false }).ok, false);
  const c = D.deskConf({ A: 1, D: 1, F: 1, G: true }); assert.equal(c.ok, true); assert.equal(c.n, 3);
  assert.equal(D.deskConf({ G: true, D: 1, F: 1 }).ok, false, '자리·눌림 없음');
  assert.equal(D.deskConf({ A: 1, G: true, F: 1 }).ok, false, '추세·눌림 없음');
  assert.equal(D.deskConf({ E: 1, G: true }).ok, false, 'BTC');
  assert.equal(D.deskConf({ E: 1, G: true, F: 1 }, { E: ['E'], G: ['G'] }).n, 2);
  assert.equal(D.FAM_KO.G, '⚡ 선행 신호');
});

test('⚡ 데스크 판단: 선행 길 증명 전엔 기록만 (G 꺼짐) · 증명되면 G 로 셈 · 다시 그림자면 안 셈 · 데스크 코인만', () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 100, ask_size: 300 }], Date.now());
  const { e } = engine(), now = Date.now(), calls = []; e.cfg.deskMode = 'shadow';
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, since: { 'KRW-A': now - 1 } };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 100, ask_size: 300 }], at: now } }; // 매도 우위 → C 없음 · 체결 없음 → B 없음
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  const fresh = t => { e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: t, px: 1001 }, D: { ok: true }, DAt: t, swing: 996 } }; e.dkLd = null; };
  const row = (m, at) => ({ at, m, src: 'u', mv: 1.5, bt: 0.1, gap: 1.2, px: 1001, stopPct: 0.6, targetPct: 1.2, dp: 5e7, krw: 1e5 }); // leadScan 거르기를 통과해 적힌 줄
  e.deskTry = async (m, x) => { calls.push([m, x]); return {}; };
  // 증명 전: 선행이 있어도 가족 아님 → 신호 없음 · 오늘 선행 기록
  S.save(L.LD.key, [row('KRW-A', now - 5e3)]); fresh(now);
  assert.equal(e.deskLeadG('KRW-A', now).fresh, true); assert.equal(e.deskLeadG('KRW-A', now).ok, false);
  assert.equal(e.deskEval('KRW-A', now), null, 'B·C 없고 G 는 증명 전');
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10); assert.equal(e.dkS.days[day].lead, 1, '기록만');
  // 증명 → G
  S.save(L.LD.key, [...proven(), row('KRW-A', now - 5e3)]); fresh(now);
  const r = e.deskEval('KRW-A', now); assert.ok(r, '선행 신호가 가족을 채움'); assert.equal(r.f.G, true);
  const sh = e.deskL().open.at(-1); assert.match(sh.f, /G/); assert.equal(sh.lg, 1);
  // 데스크 코인 아니면 선행이 있어도 안 봄
  S.save(L.LD.key, [...proven(), row('KRW-OUT', now - 5e3)]); e.dkLd = null; assert.equal(e.deskLeadG('KRW-OUT', now).fresh, false);
  // 🔧 v213 검사: 증명된 줄과 같은 신호만 = 거르기를 통과한 leadLog 줄 (30초 안) · 다른 거래소 시세만 오른 건 G 아님
  e.up = { h: leadH('KRW-A', now) }; S.save(L.LD.key, proven()); e.dkLd = null; assert.equal(e.deskLeadG('KRW-A', now).fresh, false, 'leadSigs 만으론 안 켜짐');
  S.save(L.LD.key, [...proven(), row('KRW-A', now - 40e3)]); e.dkLd = null; assert.equal(e.deskLeadG('KRW-A', now).fresh, false, '30초 지난 줄');
  // 선행 길이 다시 그림자 (평균 −) → G 안 셈
  S.save(L.LD.key, [...proven().map(x => ({ ...x, net: -x.net })), row('KRW-A', now - 5e3)]); fresh(now + 1); e.dkC['KRW-A'].sigAt = 0;
  assert.equal(e.deskEval('KRW-A', now + 1), null);
  // ⚙ 선행 길 끔 → G 안 셈
  S.save(L.LD.key, [...proven(), row('KRW-A', now - 5e3)]); e.cfg.leadLane = 'off'; fresh(now + 2); assert.equal(e.deskLeadG('KRW-A', now + 2).ok, false);
  assert.equal(calls.length, 0, '그림자만 모드');
});

test('🎯 v213 화면·연결: 카드 🔥 줄·남은 시간 · 후보 칩 · 선행 칩 · 현황판 · 서비스 워커 · README', () => {
  mem.clear();
  const now = Date.now();
  S.save(D.DK.stKey, ds0({ pool: Array.from({ length: 30 }, (_, i) => K(i)), hot: [{ m: 'KRW-H', at: now - 30 * 60e3, base: 1e7, x: 4.2, xNow: 3.1, lowAt: 0 }] }));
  S.save(D.DK.key, { rows: [], open: [], trows: [{ t: 1, id: 'cv', net: 0.1, dk: 0 }, { t: 2, id: 'cv', net: 0.3, dk: 1 }] });
  const html = DU.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live', style: 'scalp' }, now });
  assert.match(html, /🔥 H/); assert.match(html, /남은 150분/); assert.match(html, /평소 4\.2배 → 지금 3\.1배/);
  assert.match(html, /🧮 2\/40 \(데스크 1 · 데스크만 \+0\.3%\)/); assert.match(html, /후보 30개까지/);
  assert.match(html, /⚡ 선행 신호 증명 전 0\/40/); assert.match(html, /🔥 급등 자리 1\/2/);
  assert.match(D.deskBoardText({ deskMode: 'auto' }, D.dsLoad(), D.dkLoad(), []), /🔥 1/);
  const eng = read('app/js/engine.js'); assert.match(eng, /Object\.assign\(Engine\.prototype, deskPlusMethods\)/); assert.match(eng, /deskFlowCodes\?\.\(RT\.maxCodes - c0\.length\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v216.1';$/m); assert.ok(sw.includes("'js/deskplus.js'"));
  assert.match(read('app/README.md'), /v213/);
});
