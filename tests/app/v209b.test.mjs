// 🔧 v209 버그 고침 (B): 📢 상장 공지 매매 다시 해 봄 · 공지 직전 가격 · 공지 기호 읽기 하나 · 원화 마켓 공지만 · 처음 올린 시각
//  ⚡ 1분봉 기준선(시각으로) · 겹친 신호 이어 받기 · ⚡ 슬리피지 기준 · 🎚 여러 번 보는 판정 문턱 · 🧪 시계 따로 · 🌊 끊긴 기록
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const UP = await import('../../app/js/upbit.js');
const UL = await import('../../app/js/uplist.js');
const V = await import('../../app/js/v204.js');
const C = await import('../../app/js/chartsig.js');
const CG = await import('../../app/js/confgate.js');
const FL = await import('../../app/js/flow.js');
const SL = await import('../../app/js/slippage.js');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());

// ── 📢 가짜 엔진 (v204 코드 매수 길) ─────────────────────────────────
function eng(o = {}) {
  const logs = [], bought = [];
  const e = {
    ...V.methods,
    cfg: { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0 },
    st: { kill: false, positions: [], day: { trades: 0, realized: 0, startEquity: 1e6, aiKRW: 0 }, watch: { coins: [] }, waits: [], upBlock: {}, lastCycle: 0 },
    prices: {}, names: {}, polls: [],
    ph: () => ({ phase: 'trade' }), block: () => '', equity: () => 1e6, unrealized: () => 0, save() {}, log: t => logs.push(t),
    ui: { say() {}, fx() {}, popup() {} },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { bought.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw }; } },
    krwMarkets: async () => ['KRW-ABC', 'KRW-BTC'],
    // 🎯 v228.115 빗썸 실제 호가 표: 100원대는 1원 칸(1%) → 호가 3칸 거르기에 걸려 3000원대로
    api: { warnings: async () => [], orderbook: async () => [{ orderbook_units: [{ ask_price: 3000, bid_price: 2997, ask_size: 10, bid_size: 10 }] }], candles: async () => Array.from({ length: 15 }, (_, i) => ({ candle_date_time_kst: '2026-12-22T11:' + String(45 + i).padStart(2, '0') + ':00', opening_price: 2970, high_price: 2970, low_price: 2970, trade_price: 2970, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 })) },
  };
  Object.assign(e, o);
  return { e, logs, bought };
}
const NOTE = (id, title, atMin = -2) => ({ data: { notices: [{ id, title, listed_at: new Date(T0 + atMin * 60e3).toISOString() }] } });

test('buy-lanes-5 📢 다른 코드 매수가 도는 중이라 못 산 상장 공지 → 공지 10분 안에서 다음 확인 때 다시 해 봄 (산 뒤엔 다시 안 삼)', async () => {
  mem.clear();
  const { e, bought } = eng();
  e.codeIn = 'KRW-ZZZ'; // ⚡ 다른 코드 매수 주문 중
  const r1 = await e.ulNotices(NOTE(1, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0);
  assert.match(r1[0].r, /안 삼 \(다른 코드 매수 중\)/); assert.equal(bought.length, 0);
  assert.equal(UL.ulLoad().done['KRW-ABC'], undefined, '잠시 막힘은 한 번만 표시 안 함');
  e.codeIn = null;
  const r2 = await e.ulNotices(NOTE(1, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0 + 60e3);
  assert.equal(bought.length, 1, '다시 해 봐서 삼'); assert.match(r2[0].r, /^삼/);
  e.st.positions = [];
  assert.equal((await e.ulNotices(NOTE(1, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0 + 120e3)).length, 0, '산 뒤엔 다시 안 삼');
  // 공지 10분이 지나면 다시 안 해 봄
  mem.clear();
  const x = eng(); x.e.codeIn = 'KRW-ZZZ';
  await x.e.ulNotices(NOTE(2, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0); x.e.codeIn = null;
  assert.equal((await x.e.ulNotices(NOTE(2, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0 + 9 * 60e3)).length, 0);
  assert.equal(x.bought.length, 0); assert.deepEqual(UL.ulLoad().q, {});
});

test('data-io-1 📢 공지가 든 1분봉 안에서 이미 오른 것: 기준은 공지 전에 닫힌 봉 → 추격 안 함', async () => {
  const at = T0 + 20e3; // 12:00:20 KST
  const bars = [{ t: '2026-12-22T11:59:00', open: 100, close: 100, high: 100 }, { t: '2026-12-22T12:00:00', open: 100, close: 112, high: 115 }];
  assert.deepEqual(UL.ulMove(bars, 112, at), { up: 12, peak: 15 });
  assert.deepEqual(UL.ulMove([bars[1]], 112, at), { up: 12, peak: 15 }, '앞 봉이 없으면 공지가 든 봉의 시가');
  mem.clear();
  const raw = bars.map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.close, trade_price: b.close, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }));
  const { e, bought } = eng({ api: { ...eng().e.api, orderbook: async () => [{ orderbook_units: [{ ask_price: 112, bid_price: 111.95, ask_size: 10, bid_size: 10 }] }], candles: async () => raw } });
  const r = await e.ulNotices({ data: { notices: [{ id: 5, title: '[거래] 원화 마켓 디지털 자산 추가 (ABC)', listed_at: new Date(at).toISOString() }] } }, T0 + 40e3);
  assert.equal(bought.length, 0); assert.match(r[0].r, /이미 \+12%/);
});

test('data-io-2·6 공지 기호 읽기 하나 (엔진 공지도 마켓 이름 BTC·USDT 를 코인으로 안 봄) · 처음 올린 시각 먼저', () => {
  const d = UP.parseNotices({ data: { notices: [{ id: 1, title: '[거래] 비트코인(BTC) 마켓 디지털 자산 거래지원 종료 안내 (ABC, DEF)', listed_at: new Date(T0).toISOString() }] } })[0];
  assert.equal(d.kind, 'delist'); assert.deepEqual(d.syms, ['ABC', 'DEF']);
  assert.deepEqual(UP.parseNotices({ data: { notices: [{ id: 2, title: '[거래] 비트코인(BTC), 테더(USDT) 마켓 디지털 자산 추가 (SAHARA)', listed_at: new Date(T0).toISOString() }] } })[0].syms, ['SAHARA']);
  assert.deepEqual(UP.noticeSyms('[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가'), ['IOTX']);
  assert.deepEqual(UP.noticeSyms('[거래] 신규 거래지원 안내 (ABC) (KRW, BTC 마켓)'), ['ABC']);
  const ed = UP.parseNotices({ data: { notices: [{ id: 3, title: '[거래] 원화 마켓 디지털 자산 추가 (ABC)', listed_at: new Date(T0).toISOString(), first_listed_at: new Date(T0 - 3 * 86400e3).toISOString() }] } })[0];
  assert.equal(ed.at, T0 - 3 * 86400e3, '고친 옛 공지는 처음 시각 (새 공지 아님)');
  assert.equal(UL.ulSyms, UP.noticeSyms, '읽기는 한 곳');
});

test('data-io-3 업비트 BTC·USDT 마켓만 종료·유의 → 빗썸 원화 코인 안 막고 안 팖 (기록만) · 원화 마켓이나 마켓 안 말한 공지는 그대로', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '' });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.upSeen = []; e.st.upBlock = {};
  e.api = { markets: async () => ['ABC', 'XYZ'].map(s => ({ market: `KRW-${s}`, korean_name: s })), ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000 })), warnings: async () => [] };
  e.ulKick = () => null;
  const now = Date.now(), iso = ms => new Date(ms).toISOString(), closed = [], logs = [];
  e.log = t => logs.push(t);
  e.st.positions = ['ABC', 'XYZ'].map(s => ({ id: s, market: `KRW-${s}`, name: s, qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1020, openedAt: now - 60e3, mode: 'dry', scalp: true }));
  e.close = async pos => { closed.push(pos.market); e.st.positions = e.st.positions.filter(p => p !== pos); };
  const j = { data: { notices: [
    { id: 1, title: '[거래] 에이비씨(ABC) BTC 마켓 거래지원 종료 안내', listed_at: iso(now - 60e3) },
    { id: 2, title: '[거래] 거래지원 종료 안내 (XYZ)', listed_at: iso(now - 60e3) },
  ] } };
  globalThis.fetch = async () => ({ ok: true, json: async () => j });
  UP._resetUpbit();
  await e.upbitNotices(now);
  assert.deepEqual(closed, ['KRW-XYZ'], 'BTC 마켓만 종료인 ABC 는 안 팖');
  assert.equal(e.st.upBlock['KRW-ABC'], undefined); assert.ok(e.st.upBlock['KRW-XYZ'] > now);
  assert.ok(logs.some(t => /BTC 마켓만이라/.test(t)));
  assert.deepEqual(UP.noticeMkts('[거래] 에이비씨(ABC) BTC 마켓 거래지원 종료 안내'), ['BTC']);
  assert.deepEqual(UP.noticeMkts('[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가'), ['KRW', 'USDT']);
  assert.deepEqual(UP.noticeMkts('[거래] 거래지원 종료 안내 (XYZ)'), []);
  assert.deepEqual(UP.noticeMkts('[거래] 원화 마켓 거래지원 종료 안내 (XYZ)'), ['KRW']);
});

// ── ⚡ 1분봉 쌓기 ───────────────────────────────────────────────────
function walk(n, seed = 7) {
  const r = rng(seed), out = []; let p = 100;
  for (let i = 0; i < n; i++) {
    const big = r() < 0.03, c = Math.max(1, p * (1 + (big ? 0.006 : 0.0015) * gauss(r) + (big ? 0.003 : 0)));
    out.push({ t: kst(T0 + i * 60e3), open: p, close: c, high: Math.max(p, c) * (1 + 0.0005 * r()), low: Math.min(p, c) * (1 - 0.0005 * r()), value: (big ? 6000 : 1000) * (0.5 + r()) });
    p = c;
  }
  return out;
}
test('learning-1 ⚡ 1분봉 쌓기(1분마다 새 봉 하나): 기준선(아무 봉 샀다면)이 일괄 시험만큼 뽑힘 (봉 번호가 아니라 시각으로)', () => {
  mem.clear();
  const bars = walk(1500), rt = 0.1, cap = 1.5;
  const all = C.sigBacktest(bars, 1, rt, { cap }).evs;
  const self = { ...C.methods, cfg: { style: 'scalp' }, csRt: () => rt, csCap: () => cap };
  const st = { u1: {}, u5: {} };
  for (let k = 200; k <= bars.length; k++) { const win = bars.slice(Math.max(0, k - 240), k); self.csLearn('KRW-A', win, C.barMs(bars[k - 1]) + 61e3, { st }); }
  const c = st.u1['KRW-A'], nb = c.b.reduce((s, x) => s + x[1], 0);
  const t0 = C.barMs(bars[200 - 1 - CS_hold()]);
  const bAll = all.filter(e => e.k === '_b' && e.t > t0).length;
  assert.ok(bAll > 40, `일괄 기준선 ${bAll}`);
  assert.ok(nb >= bAll * 0.8, `쌓은 기준선 ${nb} vs 일괄 ${bAll}`);
});
test('learning-2 ⚡ 1분봉 쌓기: 앞 거래(20봉)가 안 끝난 같은 신호는 다음 부를 때도 안 셈 (겹친 거래로 N·t 부풀림 없음)', () => {
  mem.clear();
  const bars = walk(1500, 12), rt = 0.1, cap = 1.5;
  const self = { ...C.methods, cfg: { style: 'scalp' }, csRt: () => rt, csCap: () => cap };
  const st = { u1: {}, u5: {} };
  for (let k = 200; k <= bars.length; k++) self.csLearn('KRW-A', bars.slice(Math.max(0, k - 240), k), C.barMs(bars[k - 1]) + 61e3, { st });
  const c = st.u1['KRW-A'];
  let n = 0;
  for (const k of [0, 1]) {
    const ts = c.e.filter(x => x[1] === k && x[3]).map(x => x[0]).sort((a, b) => a - b); n += ts.length;
    for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= C.CS.hold[1], `${k ? '🗜' : '⚡'} ${ts[i - 1]}→${ts[i]} 겹침`);
  }
  assert.ok(n >= 5, `통과 신호 ${n}`);
});
function CS_hold() { return C.CS.hold[1]; }

// 가짜 엔진 (chartsig 메서드만 · v205 시험과 같음)
const series = (n, f, p0 = 100) => { const out = []; let prev = p0; for (let i = 0; i < n; i++) { const x = f(i, prev); out.push({ t: kst(T0 + i * 60e3), open: prev, close: x.c, high: Math.max(prev, x.c) + 0.05, low: Math.min(prev, x.c) - 0.05, value: x.v ?? 1000 }); prev = x.c; } return out; };
const BO = () => series(120, (i, p) => (i === 80 ? { c: 100.5, v: 5000 } : i > 80 ? { c: p + (i < 90 ? 0.08 : -0.02) } : { c: 100 + 0.1 * Math.sin(i) }));
const stOf = (n, m = 0.5) => {
  const ev = i => Array.from({ length: 25 }, (_, j) => [j * 30 + i * 7, 0, Math.round((m + (j % 2 ? 0.3 : -0.3)) * 1000), 1]);
  const agg = i => C.aggOf(ev(i).map(x => ({ t: x[0] * 60e3, k: 'bo', net: x[2] / 1000, p: 1 })));
  return { u1: Object.fromEntries(Array.from({ length: n }, (_, i) => [`KRW-C${i}`, { e: ev(i), b: [[0, 25, 12, 0]], last: 0, at: T0 }])), u5: Object.fromEntries(Array.from({ length: n }, (_, i) => [`KRW-C${i}`, { a: { ...agg(i), _b: [25, 12, 0, 0, 0, 0] }, at: T0, v: 2 }])) };
};
test('learning-4 ⚡ 차트 신호 코드 매수 슬리피지 기준 = 주문 직전 마지막 체결가 (신호 봉 종가 아님)', async () => {
  mem.clear(); S.save(C.CS.key, stOf(5, 1)); S.save('fills', []);
  const s = BO(), now = C.barMs(s[80]) + 65e3;
  const e = {
    ...C.methods,
    cfg: { style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0.01, dailyLossPct: 3, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, instantMeet: 'on' },
    st: { kill: false, positions: [], day: { trades: 0, realized: 0, startEquity: 1e6 }, watch: { coins: [] }, pending: null, upBlock: {}, auto: { on: false } },
    prices: { 'KRW-BTC': 100.52 }, pxAt: { 'KRW-BTC': { src: 'ws', at: Date.now() } }, names: { 'KRW-BTC': '비트코인' }, autoOn: false, scalpAuto: true, buyN: 0,
    block: () => '', ph: () => ({ phase: 'trade' }), log() {}, save() {}, equity: () => 1e6, unrealized: () => 0,
    async buyLock(fn) { this.buyN++; try { return await fn(); } finally { this.buyN--; } },
    api: { warnings: async () => [], orderbook: async () => [{ market: 'KRW-BTC', orderbook_units: [{ ask_price: 100.52, bid_price: 100.5, ask_size: 9, bid_size: 9 }] }] },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ uuid: 'u', avg: px, qty: krw / px, cost: krw }) },
    breaker: { recordToolUse() {} }, ui: { say() {}, fx() {}, popup() {} },
  };
  const r = await e.csAct({ m: 'KRW-BTC', tf: 1, k: 'bo', t: C.barMs(s[80]) }, { done: s.slice(0, 81), i: 80 }, now);
  assert.equal(r.act, 'code');
  const f = SL.fills().at(-1);
  assert.equal(f.ref, 100.52, `기준 ${f.ref} (신호 봉 종가 ${s[80].close} 아님)`); assert.equal(f.pct, 0);
});

test('learning-3 🎚 새 식 바꿈: 10줄마다 다시 봐도 잘못 바꿀 확률 ≤ 5% 남짓 (볼 때마다 문턱 올림)', () => {
  const r = rng(11); let sw = 0; const runs = 300;
  for (let k = 0; k < runs; k++) {
    mem.clear();
    const gh = Array.from({ length: 300 }, (_, i) => ({ at: T0 + i * 60e3, md: 'dry', cfw: [40, 60, 50], sim: gauss(r) }));
    for (let n = 30; n <= 300; n += 10) if (CG.cg2Maybe([], gh.slice(0, n), 'dry', T0 + n * 60e3).on) { sw++; break; }
  }
  assert.ok(sw / runs <= 0.08, `평균 0인데 바꾼 비율 ${(sw / runs * 100).toFixed(1)}%`);
  assert.equal(CG.cg2TNeed(1), 1.96); assert.ok(CG.cg2TNeed(2) > 2.3 && CG.cg2TNeed(10) > 3.2);
  // 진짜 좋은 식은 여전히 바뀜
  mem.clear();
  const good = Array.from({ length: 60 }, (_, i) => ({ at: T0 + i, md: 'dry', cfw: [40, 60, 50], sim: 0.3 + (i % 2 ? 0.2 : -0.2) }));
  assert.equal(CG.cg2Maybe([], good, 'dry', T0).on, true);
  // 판정 횟수 저장 · 3번째 판정은 t 2.64 필요
  mem.clear();
  const mid = (n, d) => Array.from({ length: n }, (_, i) => ({ at: T0 + i, md: 'dry', cfw: [40, 60, 50], sim: d + (i % 2 ? 1 : -1) }));
  CG.cg2Maybe([], mid(30, 0), 'dry', T0); CG.cg2Maybe([], mid(40, 0), 'dry', T0);
  assert.equal(CG.cg2All().dry.looks, 2);
  const j = CG.cg2Judge([], mid(50, 0.37), 'dry', 0, 3); assert.equal(j.ok, false); assert.match(j.why, /< 2\.64 · 3번째/);
});

test('data-io-4 🧪 싼 모델 그림자 시계(cheapAt)는 ⚡ 차트 신호 시계(csAt)와 따로 → 5분마다 그대로 돎', () => {
  const e = { ...V.methods, cfg: { style: 'scalp' }, st: { positions: [] }, prices: {}, polls: [], ui: { say() {} }, roOn: true };
  e.v204Tick(T0); const a0 = e.cheapAt;
  assert.equal(a0, T0);
  for (let t = 15e3; t < 300e3; t += 15e3) { e.csAt = T0 + t; e.v204Tick(T0 + t); } // ⚡ 차트 신호가 15초마다 csAt 을 씀
  e.csAt = T0 + 299e3; e.v204Tick(T0 + 300e3);
  assert.equal(e.cheapAt, T0 + 300e3, '5분 뒤 다시 돎'); assert.equal(e.csAt, T0 + 299e3, '차트 신호 시계는 안 건드림');
});

test('data-io-5 🌊 체결 강도: 구독에서 빠졌다 돌아온 코인(빈 시간)은 그 뒤 이어진 기록만 평소로 → 가짜 신호 없음', () => {
  const ring = [];
  for (let s = 0; s < 120; s += 5) FL.flowPush(ring, { price: 100, vol: 1700, ab: s % 10 ? 'BID' : 'ASK', at: T0 + s * 1e3 }, T0 + s * 1e3); // 0~2분 분당 약 200만 원
  for (let s = 540; s < 600; s += 5) FL.flowPush(ring, { price: 100, vol: 1700, ab: 'BID', at: T0 + s * 1e3 }, T0 + s * 1e3); // 9분에 다시 구독
  for (let s = 600; s < 660; s += 5) FL.flowPush(ring, { price: 100 + s / 1e4, vol: 2e4 / 1.5, ab: 'BID', at: T0 + s * 1e3 }, T0 + s * 1e3);
  assert.equal(FL.flowNow(ring, T0 + 659e3, FL.FLOW, T0 + 540e3), null, '다시 구독한 뒤 기록이 6분 안 됨 → 평소 모름');
  assert.deepEqual(FL.flowSigs({ 'KRW-X': ring }, ['KRW-X'], T0 + 659e3, FL.FLOW, { 'KRW-X': T0 + 540e3 }), []);
  // 끊김 없이 이어진 기록은 그대로
  const r2 = []; for (let s = 0; s < 360; s += 10) FL.flowPush(r2, { price: 100, vol: 1000, ab: s % 20 ? 'BID' : 'ASK', at: T0 + s * 1e3 }, T0 + s * 1e3);
  for (let s = 0; s < 60; s += 5) FL.flowPush(r2, { price: 100 + s / 100, vol: 20000, ab: 'BID', at: T0 + 360e3 + s * 1e3 }, T0 + 360e3 + s * 1e3);
  assert.equal(FL.flowSigs({ 'KRW-A': r2 }, ['KRW-A'], T0 + 419e3).length, 1);
});

// ── v209 다시 고침 (검토 뒤) ─────────────────────────────────
test('data-io-5 🌊 조용하던 코인(100초마다 30만 원)에 60초 동안 2천만 원 매수가 몰리면 신호 (체결 간격으로 끊김을 짐작하지 않음)', () => {
  const ring = [];
  for (let s = 0; s < 600; s += 100) FL.flowPush(ring, { price: 100, vol: 3000, ab: s % 200 ? 'BID' : 'ASK', at: T0 + s * 1e3 }, T0 + s * 1e3);
  for (let s = 0; s < 60; s += 5) FL.flowPush(ring, { price: 100 + s / 100, vol: 2e7 / 12 / 100, ab: 'BID', at: T0 + 600e3 + s * 1e3 }, T0 + 600e3 + s * 1e3);
  const x = FL.flowNow(ring, T0 + 659e3);
  assert.ok(x && x.volX >= 3, JSON.stringify(x));
  assert.equal(FL.flowSigs({ 'KRW-Q': ring }, ['KRW-Q'], T0 + 659e3).length, 1);
  // 구독을 9분에 다시 시작했으면(since) 그 앞 기록은 안 씀 → 평소 모름
  assert.equal(FL.flowNow(ring, T0 + 659e3, FL.FLOW, T0 + 540e3), null);
  assert.deepEqual(FL.flowSigs({ 'KRW-Q': ring }, ['KRW-Q'], T0 + 659e3, FL.FLOW, { 'KRW-Q': T0 + 540e3 }), []);
});

test('data-io-5 ⚡ 실시간: 코인마다 받기 시작한 시각(subSince) · 다시 연결하면 새로 · 새로 넣은 코인만 지금부터 · 뺀 코인은 지움', async () => {
  const { Realtime } = await import('../../app/js/realtime.js');
  let t = T0; const socks = [];
  class WS { constructor() { socks.push(this); } send() {} close() {} }
  const rt = new Realtime({ WS, now: () => t, timers: false });
  rt.start(); rt.want(['KRW-A', 'KRW-B'], t); socks[0].onopen();
  assert.deepEqual(rt.subSince, { 'KRW-A': T0, 'KRW-B': T0 });
  t = T0 + 60e3; rt.want(['KRW-A', 'KRW-C'], t); t += 3e3; rt.lastMsg = t; rt.check(t);
  assert.deepEqual(rt.subSince, { 'KRW-A': T0, 'KRW-C': T0 + 63e3 });
  t += 10e3; rt.lost('끊김', t); t = rt.retryAt + 1; rt.check(t); socks.at(-1).onopen();
  assert.deepEqual(rt.subSince, { 'KRW-A': t, 'KRW-C': t }, '다시 연결 → 새로');
});

test('buy-lanes-5 📢 다시 해도 소용없는 거절(이미 +8%↑ · 빗썸 유의 종목)은 코인을 끝냄 (60초마다 10분 동안 다시 안 함)', async () => {
  const at = T0 + 20e3;
  const raw = [{ candle_date_time_kst: '2026-12-22T11:59:00', opening_price: 100, high_price: 100, low_price: 100, trade_price: 100, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }, { candle_date_time_kst: '2026-12-22T12:00:00', opening_price: 100, high_price: 115, low_price: 100, trade_price: 112, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }];
  const N = { data: { notices: [{ id: 7, title: '[거래] 원화 마켓 디지털 자산 추가 (ABC)', listed_at: new Date(at).toISOString() }] } };
  mem.clear();
  const a = eng({ api: { ...eng().e.api, orderbook: async () => [{ orderbook_units: [{ ask_price: 104, bid_price: 103.95, ask_size: 10, bid_size: 10 }] }], candles: async () => raw } });
  const r = await a.e.ulNotices(N, T0 + 40e3);
  assert.match(r[0].r, /까지 갔다 내려옴/); assert.ok(UL.ulLoad().done['KRW-ABC'] > 0);
  assert.equal((await a.e.ulNotices(N, T0 + 100e3)).length, 0, '다시 안 해 봄');
  mem.clear();
  const b = eng({ api: { ...eng().e.api, warnings: async () => [{ market: 'KRW-ABC' }] } });
  await b.e.ulNotices(N, T0 + 40e3);
  assert.ok(UL.ulLoad().done['KRW-ABC'] > 0); assert.equal((await b.e.ulNotices(N, T0 + 100e3)).length, 0);
});

test('learning-4 ⚡ 슬리피지 기준: 15초 넘게 안 바뀐 마지막 가격은 안 씀 (주문 가격으로)', async () => {
  mem.clear(); S.save(C.CS.key, stOf(5, 1)); S.save('fills', []);
  const s = BO(), now = C.barMs(s[80]) + 65e3;
  const e = {
    ...C.methods,
    cfg: { style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0.01, dailyLossPct: 3, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, instantMeet: 'on' },
    st: { kill: false, positions: [], day: { trades: 0, realized: 0, startEquity: 1e6 }, watch: { coins: [] }, pending: null, upBlock: {}, auto: { on: false } },
    prices: { 'KRW-BTC': 100.62 }, pxAt: { 'KRW-BTC': { src: 'rest', at: Date.now() - 600e3 } }, names: { 'KRW-BTC': '비트코인' }, autoOn: false, scalpAuto: true, buyN: 0,
    block: () => '', ph: () => ({ phase: 'trade' }), log() {}, save() {}, equity: () => 1e6, unrealized: () => 0,
    async buyLock(fn) { this.buyN++; try { return await fn(); } finally { this.buyN--; } },
    api: { warnings: async () => [], orderbook: async () => [{ market: 'KRW-BTC', orderbook_units: [{ ask_price: 100.52, bid_price: 100.5, ask_size: 9, bid_size: 9 }] }] },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ uuid: 'u', avg: px, qty: krw / px, cost: krw }) },
    breaker: { recordToolUse() {} }, ui: { say() {}, fx() {}, popup() {} },
  };
  const r = await e.csAct({ m: 'KRW-BTC', tf: 1, k: 'bo', t: C.barMs(s[80]) }, { done: s.slice(0, 81), i: 80 }, now);
  assert.equal(r.act, 'code');
  const f = SL.fills().at(-1);
  assert.equal(f.ref, 100.52, `기준 ${f.ref} (10분 묵은 100.62 아님 → 주문 가격)`);
});
