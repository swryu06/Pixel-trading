// 📦 v204: 📢 상장 공지 매매 · 📦 박스 매매 · 🚀 BTC→알트 그림자 · 🌊 체결 강도 · ⏱ 회의 배분 · 🧪 싼 모델 그림자 · 📈 분할 익절 3단계 · ⏳ 대기 작전 여러 개
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const T3 = await import('../../app/js/tp3.js');
const CB = await import('../../app/js/codebuy.js');
const UL = await import('../../app/js/uplist.js');
const GR = await import('../../app/js/grid.js');
const BA = await import('../../app/js/btcalt.js');
const FL = await import('../../app/js/flow.js');
const PA = await import('../../app/js/pace.js');
const CS = await import('../../app/js/cheapsh.js');
const I = await import('../../app/js/instant.js');
const R = await import('../../app/js/risk.js');
const RT = await import('../../app/js/realtime.js');
const V = await import('../../app/js/v204.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00
const PH = { phase: 'trade' };
const CFG = () => ({ ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0 });

// 가짜 엔진 (코드 매수 길)
function eng(o = {}) {
  const said = [], logs = [], bought = [];
  const e = {
    ...V.methods,
    cfg: { ...CFG(), ...(o.cfg || {}) },
    st: { kill: false, positions: [], day: { trades: 0, realized: 0, startEquity: 1e6, aiKRW: 0 }, watch: { coins: [] }, waits: [], upBlock: {}, lastCycle: 0 },
    prices: {}, names: {}, polls: [],
    ph: () => PH, block: () => '', equity: () => 1e6, unrealized: () => 0, save() {}, log: t => logs.push(t),
    ui: { say: (w, t) => said.push(t), fx() {}, popup() {} },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { bought.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw }; } },
    krwMarkets: async () => ['KRW-ABC', 'KRW-XYZ', 'KRW-BTC'],
    api: {},
  };
  for (const [k, v] of Object.entries(o)) if (k !== 'cfg') e[k] = v;
  return { e, said, logs, bought };
}

// ── 📈 분할 익절 3단계 ───────────────────────────────────────────────
test('📈 3단계 계획: 금액으로 3·2·1단계 · T1 은 목표 절반(비용 ×2 위) · T1 ≥ T2 면 예전 그대로', () => {
  assert.deepEqual(T3.tp3Plan({ cost: 30000, t2Pct: 4, rt: 0.2, stopPct: 1.5 }), { t1: 2, t2: 4, n: 3, s: 0, tr: 1.5 });
  assert.equal(T3.tp3Plan({ cost: 15000, t2Pct: 4, rt: 0.2 }).n, 2);
  assert.equal(T3.tp3Plan({ cost: 9000, t2Pct: 4, rt: 0.2 }).n, 1);
  assert.equal(T3.tp3Plan({ cost: 30000, t2Pct: 0.6, rt: 0.4 }), null, 'T1(0.8) ≥ T2');
  assert.equal(T3.tp3Plan({ cost: 30000, t2Pct: 1, rt: 0.3 }).t1, 0.6, '비용 ×2');
  const u = T3.tp3Plan({ cost: 30000, t1Pct: 3, t2Pct: 6, rt: 0.2, stopPct: 2, own: true, maxMin: 120 });
  assert.deepEqual([u.t1, u.t2, u.own, u.maxMin, u.tr], [3, 6, 1, 120, 2]);
  assert.equal(T3.tp3Frac({ n: 3 }, 'tp1'), 1 / 3); assert.equal(T3.tp3Frac({ n: 2 }, 'tp1'), 0.5); assert.equal(T3.tp3Frac({ n: 3 }, 'tp2'), 0.5);
});

test('📈 3단계 매도 점검: 손절 먼저 · T1 → tp1 · T2 → tp2 · 그 뒤 추적 · 1단계는 본전+ 뒤 T2 전부 · 최대 시간', () => {
  const cfg = { ...CFG(), partialTakePct: 50 };
  const pos = { entry: 100, stop: 98, initStop: 98, target: 104, openedAt: T0, tp3: T3.tp3Plan({ cost: 30000, t2Pct: 4, rt: 0.2, stopPct: 2 }) };
  assert.equal(R.checkExit(pos, 97.9, PH, cfg, T0), 'stop', '손절은 늘 먼저');
  assert.equal(R.checkExit(pos, 101, PH, cfg, T0), '', 'T1 전: 예전 규칙 (아직 아무 일 없음)');
  assert.equal(R.checkExit(pos, 102.1, PH, cfg, T0), 'tp1');
  pos.tp3.s = 1; pos.stop = 100.3;
  assert.equal(R.checkExit(pos, 103, PH, cfg, T0), '', 'T1~T2: 본전+ 만');
  assert.equal(R.checkExit(pos, 104.2, PH, cfg, T0), 'tp2');
  pos.tp3.s = 2;
  assert.equal(R.checkExit(pos, 105, PH, cfg, T0), 'trail'); assert.ok(pos.stop > 100.3 && pos.stop < 105);
  assert.equal(R.checkExit(pos, pos.stop - 0.01, PH, cfg, T0), 'stop');
  // 1단계
  const one = { entry: 100, stop: 98, initStop: 98, target: 104, openedAt: T0, tp3: T3.tp3Plan({ cost: 9000, t2Pct: 4, rt: 0.2 }) };
  assert.equal(R.checkExit(one, 102.5, PH, cfg, T0), 'trail'); assert.ok(Math.abs(one.stop - 100 * (1 + R.roundTripPct(cfg) / 100)) < 1e-9); assert.equal(one.tp3.s, 1);
  assert.equal(R.checkExit(one, 104, PH, cfg, T0), 'target');
  // own: 최대 시간 · T1 전엔 예전 규칙에 안 넘김 ('')
  const own = { entry: 100, stop: 98, initStop: 98, target: 106, openedAt: T0, scalp: false, tp3: T3.tp3Plan({ cost: 30000, t1Pct: 3, t2Pct: 6, rt: 0.2, own: true, maxMin: 120 }) };
  assert.equal(R.checkExit(own, 101, PH, cfg, T0 + 60e3), '');
  assert.equal(R.checkExit(own, 101, PH, cfg, T0 + 120 * 60e3), 'time');
});

test('📈 엔진: tp1 → 1/3 팖 · 단계 올림 · 본전+ 손절선 · 다 팔리면 단계 안 올림 · 회의 매수(스윙)에만 붙음', async () => {
  const { e, said } = eng();
  const closes = [];
  e.close = async (pos, why, px, frac) => { closes.push([why, frac]); pos.qty *= 1 - frac; };
  const pos = { name: '에이', entry: 100, stop: 98, initStop: 98, qty: 300, mode: 'dry', tp3: T3.tp3Plan({ cost: 30000, t2Pct: 4, rt: 0.2, stopPct: 2 }) };
  e.st.positions = [pos];
  assert.equal(await e.tp3Act(pos, 'tp1', 102.1), 1);
  assert.deepEqual(closes[0], ['partial', 1 / 3]); assert.ok(pos.stop > 100 && pos.stop < 102.1, '본전+'); assert.match(said.at(-1), /T1 \+2% 도달 → 1\/3 팔았어요/);
  assert.equal(await e.tp3Act(pos, 'tp2', 104.1), 2); assert.deepEqual(closes[1], ['partial', 0.5]);
  const gone = { ...pos, tp3: { ...pos.tp3, s: 0 } }; e.st.positions = [gone]; e.close = async p => { e.st.positions = []; };
  assert.equal(await e.tp3Act(gone, 'tp1', 102.1), null); assert.equal(gone.tp3.s, 0);
  // 붙이기
  const sw = { entry: 100, target: 104, initStop: 98, cost: 30000, mode: 'dry' };
  e.cfg.partialTakePct = 50; assert.ok(e.tp3Init(sw)); assert.equal(sw.tp3.n, 3);
  for (const p of [{ ...sw, tp3: undefined, scalp: true }, { ...sw, tp3: undefined, mode: 'hand' }, { ...sw, tp3: undefined, big4: {} }]) assert.equal(e.tp3Init(p), null);
  e.cfg.tp3 = 'off'; assert.equal(e.tp3Init({ ...sw, tp3: undefined }), null);
  const src = read('app/js/engine.js');
  assert.match(src, /if \(why === 'tp1' \|\| why === 'tp2'\) return this\.tp3Act\?\.\(pos, why, px\);/);
  assert.match(src, /this\.tp3Init\?\.\(this\.st\.positions\.at\(-1\)\)/);
  assert.match(read('app/js/engine-sell.js'), /if \(pos\.own\) return null;/);
});

// ── 📢 상장 공지 매매 ─────────────────────────────────────────────────
test('📢 공지 읽기: 원화 마켓 디지털 자산 추가 · 신규 거래지원 안내 · 유의·종료·연기는 아님 · 기호 없는 것 뺌', () => {
  for (const t of ['[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가', '[거래] 원화 마켓 디지털 자산 추가 (ABC, XYZ)', '[거래] 신규 거래지원 안내 (ABC)', '[거래] BTC 마켓 디지털 자산 추가 (ABC)']) assert.equal(UL.ulKind(t), 'listing', t);
  for (const t of ['[거래] 유의 종목 지정 안내 (ABC)', '[거래] 거래지원 종료 안내 (ABC)', '[거래] 원화 마켓 디지털 자산 추가 일정 연기 (ABC)', '[입출금] ABC 입출금 일시 중단', '[이벤트] 신규 거래지원 기념 에어드랍 (ABC)']) assert.equal(UL.ulKind(t), null, t);
  const j = { data: { notices: [
    { id: 11, title: '[거래] 원화 마켓 디지털 자산 추가 (ABC, XYZ)', listed_at: '2026-12-22T11:58:00+09:00' },
    { id: 12, title: '[거래] 디지털 자산 추가 안내', listed_at: '2026-12-22T11:58:00+09:00' },
    { id: 13, title: '[거래] 유의 종목 지정 (ABC)', listed_at: '2026-12-22T11:58:00+09:00' },
  ] } };
  assert.deepEqual(UL.ulParse(j), [{ id: '11', title: '[거래] 원화 마켓 디지털 자산 추가 (ABC, XYZ)', at: T0 - 2 * 60e3, syms: ['ABC', 'XYZ'] }]);
  const bars = Array.from({ length: 15 }, (_, i) => ({ close: 100 + i }));
  assert.equal(UL.ulUp(bars, 110), +((110 / 104 - 1) * 100).toFixed(2), '10분 전 봉 기준');
  assert.equal(UL.ulUp([], 110), null);
});

// 🎯 v228.118 빗썸 실제 호가 표: 100원대는 1원 칸(1%) → 호가 3칸 거르기에 걸려 값 ×30 (비율은 그대로)
const PXK = 30;
const book = (ask, bid) => [{ orderbook_units: [{ ask_price: ask * PXK, bid_price: bid * PXK, ask_size: 10, bid_size: 10 }] }];
const c1 = (n, px) => Array.from({ length: n }, (_, i) => ({ candle_date_time_kst: '2026-12-22T11:' + String(45 + i).padStart(2, '0') + ':00', opening_price: px * PXK, high_price: px * PXK, low_price: px * PXK, trade_price: px * PXK, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }));
const NOTE = (id, title, atMin = -2) => ({ data: { notices: [{ id, title, listed_at: new Date(T0 + atMin * 60e3).toISOString() }] } });

test('📢 엔진: 새 상장 공지 → 빗썸 원화 코인 바로 삼 (×0.5 · 손절 −2% · +3/+6 사다리 · 2시간 · own) · 공지 번호·코인 한 번만 · 상장 회의 줄에서 뺌', async () => {
  mem.clear();
  const { e, bought, logs } = eng({ api: { warnings: async () => [], orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } });
  e.upListings = [{ market: 'KRW-ABC' }];
  const r = await e.ulNotices(NOTE(1, '[거래] 원화 마켓 디지털 자산 추가 (ABC, QQQ)'), T0);
  assert.equal(r.length, 1, 'QQQ 는 빗썸에 없음'); assert.match(r[0].r, /^삼/);
  assert.equal(bought.length, 1); assert.equal(bought[0].m, 'KRW-ABC');
  const p = e.st.positions[0];
  assert.equal(p.via, 'upListing'); assert.equal(p.own, 1); assert.equal(p.scalp, false);
  assert.deepEqual([p.tp3.t1, p.tp3.t2, p.tp3.maxMin, p.tp3.own], [3, 6, 120, 1]);
  assert.ok(Math.abs((1 - p.stop / p.entry) * 100 - 2) < 1e-6, '손절 −2%');
  assert.deepEqual(e.upListings, [], '같은 코인 상장 회의는 안 엶');
  assert.equal(J.ENTRY_LABEL.upListing, '📢 상장 공지 매매');
  // 같은 공지 · 같은 코인 다른 공지 → 다시 안 삼
  e.st.positions = [];
  assert.equal((await e.ulNotices(NOTE(1, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0 + 60e3)).length, 0);
  assert.equal((await e.ulNotices(NOTE(2, '[거래] 신규 거래지원 안내 (ABC)'), T0 + 60e3)).length, 0);
  assert.equal(bought.length, 1);
  assert.ok(logs.some(t => /📢 .*업비트 상장 공지 → 삼/.test(t)));
});

test('📢 엔진: 안 삼 — 10분 넘은 공지 · 호가 0.4% 넘음 · 이미 +8% 넘게 오름 · 유의 · 막힘(브레이커 등) · 직접 주문 · ⚙ 끔', async () => {
  const run = async (o, note = NOTE(5, '[거래] 원화 마켓 디지털 자산 추가 (ABC)')) => { mem.clear(); const x = eng({ api: { warnings: async () => [], orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) }, ...o }); const r = await x.e.ulNotices(note, T0); return { r, x }; };
  assert.equal((await run({}, NOTE(5, '[거래] 원화 마켓 디지털 자산 추가 (ABC)', -11))).x.bought.length, 0, '10분 넘음');
  let t = await run({ api: { warnings: async () => [], orderbook: async () => book(100, 99.5), candles: async () => c1(15, 99) } });
  assert.equal(t.x.bought.length, 0); assert.match(t.r[0].r, /호가 차이/);
  t = await run({ api: { warnings: async () => [], orderbook: async () => book(110, 109.99), candles: async () => c1(15, 100) } });
  assert.equal(t.x.bought.length, 0); assert.match(t.r[0].r, /이미 \+10%/);
  t = await run({ api: { warnings: async () => [{ market: 'KRW-ABC' }], orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } });
  assert.match(t.r[0].r, /유의/);
  t = await run({ api: { warnings: async () => { throw new Error('x'); }, orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } });
  assert.match(t.r[0].r, /유의 종목 목록을 못 받음/);
  t = await run({ block: () => '서킷 브레이커 정지 단계' });
  assert.equal(t.x.bought.length, 0); assert.match(t.r[0].r, /서킷 브레이커/);
  t = await run({ cfg: { mode: 'hand' } }); assert.deepEqual(t.r, []);
  t = await run({ cfg: { upListing: 'off' } }); assert.deepEqual(t.r, []);
  // 🧭 성적 쉼
  mem.clear(); S.save('entryOff', { upListing: { until: T0 + 86400e3, why: '최근 15번 평균 -1%' } });
  const x = eng({ cfg: { restProbe: false }, api: { warnings: async () => [], orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } }); // 🚀④ ⚙ 쉼 맛보기 끔
  const r = await x.e.ulNotices(NOTE(6, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0);
  assert.equal(x.bought.length, 0); assert.match(r[0].r, /성적 쉼/);
  // 🚀④ 기본(쉼 맛보기 켬): 쉬는 중이어도 ×0.5 맛보기로 삼 (유형마다 하루 3번)
  mem.clear(); S.save('entryOff', { upListing: { until: T0 + 86400e3, why: '최근 15번 평균 -1%' } });
  const y = eng({ api: { warnings: async () => [], orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } });
  await y.e.ulNotices(NOTE(6, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0);
  assert.equal(y.bought.length, 1);
  assert.match(read('app/js/engine-watch.js'), /this\.ulKick\?\.\(j, now\);/);
});

// ── 📦 박스 매매 ────────────────────────────────────────────────────
const box15 = (n = 24, lo = 100, hi = 102) => Array.from({ length: n }, (_, i) => { const up = [1, 0, 0, 1, 1, 0][Math.floor(i / 4) % 6] === 1; const c = up ? hi - 0.2 : lo + 0.2; return { t: `T${String(i).padStart(3, '0')}`, open: c, high: i % 4 === 1 && up ? hi : c + 0.1, low: i % 4 === 1 && !up ? lo : c - 0.1, close: c }; });

test('📦 상자 찾기: 폭 · 닿음 위·아래 2번↑ · 기울기 · 상자 안 · 살 자리(아래 25%) · 손절 = 아래 − 0.5 ATR', () => {
  const b = GR.gridBox(box15(), 0.2);
  assert.ok(!b.no, JSON.stringify(b)); assert.equal(b.w, 2); assert.ok(b.top >= 2 && b.bot >= 2);
  assert.match(GR.gridBox(box15(24, 100, 100.5), 0.2).no, /좁음/);
  assert.match(GR.gridBox(box15(24, 100, 101.5), 0.6).no, /좁음/, '비용 ×3');
  const trend = Array.from({ length: 24 }, (_, i) => ({ t: `T${i}`, open: 100 + i * 0.08, high: 100.3 + i * 0.08, low: 99.9 + i * 0.08, close: 100.1 + i * 0.08 }));
  assert.ok(GR.gridBox(trend, 0.2).no);
  assert.match(GR.gridBox(box15(10), 0.2).no, /봉 모자람/);
  const pl = GR.gridPlan(b, 100.3, 0.2, 3);
  assert.ok(!pl.no); assert.equal(pl.sell, 101.5); assert.ok(pl.stop < 100); assert.ok(pl.tgtPct > 1);
  assert.match(GR.gridPlan(b, 101, 0.2, 3).no, /아래 25% 밖/);
  assert.match(GR.gridPlan(b, 100.3, 0.2, 0.2).no, /한도/);
  // 보유 점검: 위쪽 선이면 전부 · 최대 시간 · 손절은 먼저
  const pos = { entry: 100.3, stop: 99.8, initStop: 99.8, target: 101.5, openedAt: T0, grid: { sell: 101.5, maxMin: 360 } };
  assert.equal(R.checkExit(pos, 101.6, PH, CFG(), T0), 'target');
  assert.equal(R.checkExit(pos, 100.5, PH, CFG(), T0), '');
  assert.equal(R.checkExit(pos, 100.5, PH, CFG(), T0 + 360 * 60e3), 'time');
  assert.equal(R.checkExit(pos, 99.7, PH, CFG(), T0), 'stop');
});

test('📦 성적 쉼: 최근 15번 합계 마이너스면 3일 · 하루 손실 한도 · 동시 2개 · 상자 깨짐은 6시간 금지', () => {
  const ts = n => Array.from({ length: n }, (_, i) => ({ at: new Date(T0 - (n - i) * 60e3).toISOString(), pct: i === 0 ? -5 : 0.2, pnl: -10, via: 'grid', mode: 'dry' }));
  const g = GR.gridBlank();
  assert.equal(GR.gridPerf(g, ts(14), T0).off, false, '15번 전');
  const p = GR.gridPerf(g, ts(15), T0); assert.equal(p.off, true); assert.equal(p.changed, true); assert.equal(g.off.until, T0 + 3 * 86400e3);
  assert.equal(GR.gridPerf(g, ts(15), T0 + 3 * 86400e3 + 1).off, false, '쉰 뒤엔 그 뒤 거래로 새로');
  assert.equal(GR.gridDayPnl(ts(3), T0), -30);
  mem.clear();
  const { e } = eng();
  e.st.positions = [{ via: 'grid', market: 'KRW-A' }, { via: 'grid', market: 'KRW-B' }];
  assert.match(e.gridWhy(T0), /2개 다 참/);
  e.st.positions = [];
  J.logTrade({ at: new Date(T0 - 60e3).toISOString(), pid: 'p1', market: 'KRW-A', name: '에이', pnl: -9000, pct: -1, why: 'stop', via: 'grid', mode: 'dry' });
  assert.match(e.gridWhy(T0), /오늘 그리드 손실/);
  e.gridBans(T0); assert.ok(e.gridG().ban['KRW-A'] > T0);
  e.st.watch.coins = [{ m: 'KRW-A' }, { m: 'KRW-B' }, { m: 'KRW-USDT' }];
  assert.deepEqual(e.gridList(T0).filter(m => m === 'KRW-A' || m === 'KRW-B' || m === 'KRW-USDT'), ['KRW-B']);
});

test('📦 엔진: 상자 아래 25% → 작게 삼 (via grid · own · 위쪽 선 · 6시간) · 한 번에 하나 · 📋 줄', async () => {
  mem.clear();
  const raw = box15().map((b, i) => ({ candle_date_time_kst: `2026-12-22T0${Math.floor(i / 4)}:${String((i % 4) * 15).padStart(2, '0')}:00`, opening_price: b.open * PXK, high_price: b.high * PXK, low_price: b.low * PXK, trade_price: b.close * PXK, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }));
  const { e, bought, said } = eng({ api: { candles: async () => raw, orderbook: async () => book(100.3, 100.25) } });
  e.st.watch.coins = [{ m: 'KRW-GRD' }]; e.cfg.favorites = []; e.prices['KRW-GRD'] = 100.3 * PXK;
  const p = await e.gridRun(T0);
  assert.ok(p, said.join('\n')); assert.equal(bought.length, 1); assert.equal(p.via, 'grid'); assert.equal(p.own, 1); assert.ok(Math.abs(p.grid.sell - 101.5 * PXK) < 1e-6, String(p.grid.sell));
  assert.match(said[0], /📦 박스 매매: .*아래쪽이라 작게 삽니다/);
  assert.match(GR.gridBoardText(e.gridG(), e.cfg, e.gridInfo(T0)), /^📦 박스 매매 \(그냥 해보기 · 작게\): 보유 1\/2 · 산 1번/);
  assert.equal(GR.gridBoardText({}, { grid: 'off' }), '📦 박스 매매: 꺼짐 (설정)');
  assert.equal(J.ENTRY_LABEL.grid, '📦 박스 매매');
  // 가격이 위쪽이면 안 삼
  const x = eng({ api: { candles: async () => raw, orderbook: async () => book(101.2, 101.1) } }); x.e.st.watch.coins = [{ m: 'KRW-GRD' }]; x.e.cfg.favorites = []; x.e.prices['KRW-GRD'] = 101.2 * PXK;
  mem.clear(); assert.equal(await x.e.gridRun(T0), null); assert.equal(x.bought.length, 0);
});

// ── 🚀 BTC 급등 → 알트 (그림자) ──────────────────────────────────────
test('🚀 베타·지연 재기 · 급등 때 덜 따라온 고베타 2개 · 1분봉 채점 · 증명(30줄 · 평균 > 1 SE)', () => {
  const btc = [], alt = [];
  let pb = 100, pa = 10;
  for (let i = 0; i < 220; i++) { const x = Math.sin(i * 1.7) * 0.5; pb *= 1 + x / 100; pa *= 1 + 2 * x / 100; const t = `T${String(i).padStart(4, '0')}`; btc.push({ t, close: pb, high: pb, low: pb }); alt.push({ t, close: pa, high: pa * 1.003, low: pa }); }
  const st = BA.baUpdate(null, btc, alt), b = BA.baBeta(st);
  assert.ok(Math.abs(b.beta - 2) < 0.01, JSON.stringify(b)); assert.ok(b.n >= 200);
  assert.equal(BA.baUpdate(st, btc, alt).sw, st.sw, '본 봉은 다시 안 셈');
  const polls = [{ at: T0 - 5 * 60e3, px: { 'KRW-BTC': 100, 'KRW-A': 10, 'KRW-B': 10, 'KRW-C': 10 } }, { at: T0, px: { 'KRW-BTC': 101, 'KRW-A': 10.05, 'KRW-B': 10.25, 'KRW-C': 10.01 } }];
  const w = BA.btc5(polls, T0); assert.equal(w.btc, 1);
  const stats = { 'KRW-A': st, 'KRW-B': st, 'KRW-C': { ...st, sx0y: st.sxx * 0.5 } };
  assert.deepEqual(BA.baPick(stats, w).map(x => x.m), ['KRW-A'], 'B 는 이미 따라옴 · C 는 베타 낮음');
  assert.deepEqual(BA.baPick(stats, { ...w, btc: 0.5 }), []);
  const at = Date.parse('2026-12-22T12:00:00+09:00'), bars = Array.from({ length: 70 }, (_, i) => ({ t: `2026-12-22T12:${String(i % 60).padStart(2, '0')}:00`.replace('12:', i >= 60 ? '13:' : '12:'), open: 100, high: i === 5 ? 103 : 100.1, low: 99.9, close: 100 }));
  assert.ok(BA.baGrade(bars, 100, 0.4, 0.2, at) > 0.5, '목표 먼저');
  assert.equal(BA.baGrade(bars.slice(0, 5), 100, 0.4, 0.2, at), null);
  assert.equal(BA.baProof(Array.from({ length: 29 }, () => ({ net: 1 }))).ok, false);
  assert.equal(BA.baProof(Array.from({ length: 30 }, (_, i) => ({ net: i % 2 ? 0.5 : 0.3 }))).ok, true);
  assert.equal(BA.baProof(Array.from({ length: 30 }, (_, i) => ({ net: i % 2 ? 3 : -2.8 }))).ok, false, '평균 > SE 아님');
  assert.match(BA.baBoardText({ rows: [], stats: {} }, CFG()), /그림자만 · 실전 안 삼/);
});

test('🚀 엔진: 급등이면 기록만 (주문 없음) · 30분에 한 번 · 65분 뒤 채점', async () => {
  mem.clear();
  const { e, logs } = eng({ api: { candles: async () => [] } });
  e.polls = [{ at: T0 - 5 * 60e3, px: { 'KRW-BTC': 100, 'KRW-A': 10 } }, { at: T0, px: { 'KRW-BTC': 101, 'KRW-A': 10 } }];
  const g = e.baG(); g.stats['KRW-A'] = { sxx: 100, sx0y: 150, sx1y: 30, sw: 150, last: 'x', at: T0 };
  e.baUpd = T0;
  await e.baRun(T0);
  assert.equal(g.rows.length, 1); assert.equal(g.rows[0].m, 'KRW-A'); assert.equal(g.rows[0].k, 0.5); assert.equal(e.st.positions.length, 0);
  assert.match(logs[0], /그림자만/);
  await e.baRun(T0 + 60e3); assert.equal(g.rows.length, 1, '30분 쿨다운');
  e.baUpd = Infinity; await e.baRun(T0 + 66 * 60e3); assert.equal(g.rows[0].x, 1, '봉 모자람 → 다시');
});

// ── 🌊 체결 강도 ────────────────────────────────────────────────────
test('🌊 체결 강도: 60초 시장가 매수 70%↑ · 평소 3배↑ · 1천만 원↑ · 안 내림 → 즉시 회의 출처 flow', () => {
  const ring = [];
  for (let s = 0; s < 360; s += 10) FL.flowPush(ring, { price: 100, vol: 1000, ab: s % 20 ? 'BID' : 'ASK', at: T0 + s * 1e3 }, T0 + s * 1e3); // 평소: 10초에 10만 원
  for (let s = 0; s < 60; s += 5) FL.flowPush(ring, { price: 100 + s / 100, vol: 20000, ab: s % 30 ? 'BID' : 'ASK', at: T0 + 360e3 + s * 1e3 }, T0 + 360e3 + s * 1e3);
  const now = T0 + 419e3, x = FL.flowNow(ring, now);
  assert.ok(x.share >= 80 && x.volX > 3, JSON.stringify(x)); assert.equal(FL.flowSigs({ 'KRW-A': ring }, ['KRW-A'], now).length, 1);
  const ring2 = []; for (let s = 0; s < 420; s += 5) FL.flowPush(ring2, { price: 100, vol: 30000, ab: 'BID', at: T0 + s * 1e3 }, T0 + s * 1e3);
  assert.deepEqual(FL.flowSigs({ 'KRW-B': ring2 }, ['KRW-B'], T0 + 419e3), [], '평소와 같음');
  const r3 = []; for (let s = 0; s < 360; s += 30) FL.flowPush(r3, { price: 100, vol: 1000, ab: 'ASK', at: T0 + s * 1e3 }, T0 + s * 1e3);
  for (let s = 0; s < 60; s += 5) FL.flowPush(r3, { price: 100 + s / 100, vol: 20000, ab: 'BID', at: T0 + 360e3 + s * 1e3 }, T0 + 360e3 + s * 1e3);
  const sg = FL.flowSigs({ 'KRW-C': r3 }, ['KRW-C'], T0 + 419e3);
  assert.equal(sg.length, 1); assert.equal(sg[0].src, 'flow'); assert.equal(sg[0].share, 100);
  assert.match(I.imText(sg[0], '씨'), /^🎯 체결 강도: 씨 60초 시장가 매수 100% · 체결 금액 평소의 \d+(\.\d+)?배 → 즉시 회의$/);
  assert.equal(FL.flowNow(r3.slice(-5), T0 + 419e3), null, '평소를 모름');
  assert.equal(FL.flowPush([], { price: 1, vol: 1 }).length, 0, '쪽 모르면 안 씀');
  assert.equal(I.IM_SRC.flow, '🌊 체결 강도'); assert.equal(I.IM_WHO.flow, 'TAPE');
  // 실시간 메시지에 체결 쪽
  assert.equal(RT.parseMsg(JSON.stringify({ type: 'ticker', code: 'KRW-A', trade_price: 5, trade_volume: 2, ask_bid: 'BID' })).ab, 'BID');
  assert.equal(RT.parseMsg('{"ty":"ticker","cd":"KRW-A","tp":5,"tv":2,"ab":"ASK"}').ab, 'ASK');
  // 엔진: 기록 → imSigs 에 나옴
  const e = { ...I.methods, cfg: { style: 'scalp', instantMeet: 'on' }, st: { positions: [], watch: { coins: [{ m: 'KRW-C' }] }, waits: [] }, prices: {} };
  for (const [t, v, b, p] of r3) e.imFlowPush({ market: 'KRW-C', price: p, vol: v / p, ab: b ? 'BID' : 'ASK', at: t }, t);
  assert.ok(e.imSigs(T0 + 419e3).some(s => s.src === 'flow' && s.m === 'KRW-C'));
  assert.match(read('app/js/engine.js'), /this\.imFlowPush\?\.\(t, now\);/);
});

// ── ⏱ 회의 배분 · ⏳ 대기 작전 ─────────────────────────────────────────
test('⏱ 회의 간격: 바쁨 짧게(5분↑) · 조용 길게(30분↓) · 하루 회의가 많으면 안 짧게 · 기록 모자라면 기본 · 평균 배수 ≈ 1', () => {
  assert.equal(PA.paceMin(15, 0.5), 15);
  assert.equal(PA.paceMin(15, 0), 30); assert.equal(PA.paceMin(15, 1), 5);
  assert.equal(PA.paceMin(15, 0.95, true), 15, '오늘 많음');
  assert.equal(PA.paceMin(15, null), 15);
  let s = 0; for (let i = 0; i < 1000; i++) s += PA.rateOf((i + 0.5) / 1000); assert.ok(Math.abs(s / 1000 - 1) < 0.2, String(s / 1000));
  const polls = [{ at: T0 - 5 * 60e3, px: {}, acc: {} }, { at: T0, px: {}, acc: {} }];
  for (let i = 0; i < 12; i++) { polls[0].px[`KRW-${i}`] = 100; polls[1].px[`KRW-${i}`] = 100 + i / 10; polls[0].acc[`KRW-${i}`] = 1e6; polls[1].acc[`KRW-${i}`] = 2e6; }
  assert.deepEqual(PA.actNow(polls, T0), { vol: 0.6, turn: 12e6 });
  assert.equal(PA.actNow(polls.slice(1), T0), null);
  assert.equal(PA.pctRank([1, 2, 3, 4], 3.5), 0.75);
  // 대기 작전 상한
  assert.equal(PA.waitCapOf(1e6, 3e5), 3); assert.equal(PA.waitCapOf(2e6, 3e5), 6); assert.equal(PA.waitCapOf(1.5e6, 3e5), 5); assert.equal(PA.waitCapOf(undefined, 3e5), 3, '현금 모르면 예전 3개');
  assert.match(PA.paceBoardText({ min: 10, base: 15, p: 0.9, n: 4, cap: 5 }, CFG()), /^⏱ 회의 간격: 지금 10분 \(기본 15분 · 활동 90% · 오늘 4번\) · ⏳ 대기 작전 상한 5개$/);
});

test('⏱ 엔진: everyMin 이 활동 맞춤 · ⚙ 끔이면 기본 · 오늘 회의가 많으면 안 짧게 · 대기 작전 상한이 현금으로', async () => {
  mem.clear();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { style: 'scalp', analysisEveryMin: 15, meetPace: 'on' });
  assert.equal(e.everyMin(), 15, '기록 모자람');
  e.paceP = 0.99; const g = e.paceG(); g.day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); g.t0 = Date.now() - 60 * 60e3; g.act = 60; g.n = 2;
  assert.ok(e.everyMin() < 15);
  g.n = 10; assert.equal(e.everyMin(), 15, '1시간에 10번이면 많음');
  e.paceP = 0.05; assert.ok(e.everyMin() > 15);
  e.cfg.meetPace = 'off'; assert.equal(e.everyMin(), 15);
  e.freeCash = 1e9; assert.equal(e.waitCap(), 6); e.freeCash = 0; assert.equal(e.waitCap(), 3);
  assert.match(read('app/js/engine.js'), /trimWaits\(list\.filter\(w => !w\.sh\), this\.waitCap\?\.\(\)\)/); // 🚀⑥ 그림자 눌림은 따로 셈
  assert.match(read('app/js/engine-shadow.js'), /this\.waitCap\?\.\(\) \?\? WAIT_MAX/);
  // 6개까지 세움
  const { trimWaits } = await import('../../app/js/engine-rules.js');
  assert.equal(trimWaits(Array.from({ length: 8 }, (_, i) => ({ market: `KRW-${i}` })), 6).length, 6);
});

// ── 🧪 싼 모델 그림자 ────────────────────────────────────────────────
test('🧪 비교: 방향 일치 80%↑ (영민은 분위기도) · 결과 채점 · 40번 90%↑면 바꿈 · 되돌림', () => {
  assert.equal(CS.cheapest({ a: [4, 20], b: [0.1, 0.5], c: [2, 10] }), 'b');
  const a = { regime: 'neutral', items: [{ market: 'KRW-A', score: 1 }, { market: 'KRW-B', score: -1 }, { market: 'KRW-C', score: 0.2 }] };
  assert.equal(CS.csCompare(a, { regime: 'neutral', items: [{ market: 'KRW-A', score: 2 }, { market: 'KRW-B', score: -0.6 }, { market: 'KRW-C', score: -0.4 }] }, 'VIBE').ok, true);
  assert.equal(CS.csCompare(a, { regime: 'risk_on', items: a.items }, 'VIBE').ok, false, '분위기 다름');
  assert.equal(CS.csCompare(a, { regime: 'risk_on', items: a.items }, 'NOVA').ok, true, '기찬은 분위기 안 봄');
  const c = CS.csCompare(a, { items: [{ market: 'KRW-A', score: -1 }, { market: 'KRW-B', score: -1 }] }, 'NOVA');
  assert.deepEqual([c.ok, c.r, c.n], [false, 0.5, 2]);
  assert.deepEqual(CS.csOutcome({ mk: c.mk, px: { 'KRW-A': 100, 'KRW-B': 100 } }, m => (m === 'KRW-A' ? 99 : 101)), { e: 0, c: 1 });
  const rows = n => Array.from({ length: n }, (_, i) => ({ at: T0 + i, ok: i % 20 !== 0, out: { e: 0, c: i < 5 ? 1 : 0 } }));
  const st = { rows: rows(39) }; assert.equal(CS.csDecide(st, T0), null);
  st.rows = rows(40); assert.equal(CS.csDecide(st, T0 + 99), 'on'); assert.equal(st.sw.on, true);
  st.rows.push(...Array.from({ length: 20 }, (_, i) => ({ at: T0 + 200 + i, ok: i % 4 !== 0, sw: 1 })));
  assert.equal(CS.csDecide(st, T0 + 300), 'off'); assert.equal(st.sw.on, false);
  const bad = { rows: rows(40).map((r, i) => ({ ...r, out: { e: i < 2 ? 1 : 0, c: 0 } })) }; assert.equal(CS.csDecide(bad, T0), null, '결과가 더 나쁨');
});

test('🧪 창구: 기찬·영민 정리 요청만 · 4번에 1번 가장 싼 모델로 한 번 더 (본 답은 그대로) · 바꾸면 싼 모델로 · 웹 검색·다른 직원은 그대로', async () => {
  mem.clear();
  const calls = [];
  const llm = { modelFor: () => 'claude-sonnet-5-5', ask: async o => { calls.push(o); return { json: { items: [{ market: 'KRW-A', score: 1 }] }, usd: 0.001 }; } };
  for (let i = 0; i < 4; i++) await CS.csAsk(llm, { schema: {}, who: 'NOVA', tier: 'collect' }, T0);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(calls.length, 5); assert.equal(calls[4].model, 'claude-haiku-5-5'); assert.equal(calls[4].who, '🧪 싼 모델 그림자');
  assert.equal(CS.csLoad().NOVA.rows.length, 1); assert.equal(CS.csLoad().NOVA.rows[0].ok, true);
  calls.length = 0;
  await CS.csAsk(llm, { schema: {}, who: 'BULL' }, T0); await CS.csAsk(llm, { tools: [{}], who: 'NOVA' }, T0);
  assert.deepEqual(calls.map(c => c.model), [undefined, undefined]);
  const cheap = { modelFor: () => 'claude-haiku-5-5', ask: async o => { calls.push(o); return { json: {} }; } };
  calls.length = 0; for (let i = 0; i < 4; i++) await CS.csAsk(cheap, { schema: {}, who: 'VIBE' }, T0); assert.equal(calls.length, 4, '이미 가장 쌈');
  const g = CS.csLoad(); g.NOVA.sw = { on: true, at: T0 }; S.save('cheapSh', g);
  calls.length = 0; await CS.csAsk(llm, { schema: {}, who: 'NOVA' }, T0); assert.equal(calls[0].model, 'claude-haiku-5-5', '바꿨으면 싼 모델');
  assert.match(CS.csNote(CS.csLoad(), { VIBE: 'claude-haiku-5-5' }), /기찬: 싼 모델로 바꿈 .* 영민: 이미 가장 싼 모델/);
  assert.match(read('app/js/ai.js'), /return csAsk\(this\.claude, opts\);/);
  assert.match(read('app/js/main.js'), /csNote\(undefined, \{ NOVA: engine\.llm\?\.models\?\.\('NOVA'\)/);
  const { PRICES } = await import('../../app/js/llm.js'); assert.ok(PRICES[CS.cheapest()], '가격표 안 모델만');
});

// ── 🤖 코드 매수 공통 · 연결 ───────────────────────────────────────────
test('🤖 코드 매수: ×0.5 · 최소 5,000원 · 막힘 이유 (직접 주문 · 매매 시간 · 보유 · 매수 잠금 · block)', async () => {
  assert.equal(CB.codeSize({ krw: 30000, maxLossKRW: 600, stopPct: 1 }).krw, 15000);
  assert.match(CB.codeSize({ krw: 8000, maxLossKRW: 600, stopPct: 1 }).reject, /최소 주문/);
  const { e } = eng();
  assert.equal(e.codeNo('KRW-A'), '');
  e.cfg.mode = 'hand'; assert.match(e.codeNo('KRW-A'), /직접 주문/); e.cfg.mode = 'dry';
  e.ph = () => ({ phase: 'off' }); assert.match(e.codeNo('KRW-A'), /매매 시간/); e.ph = () => PH;
  e.st.positions = [{ market: 'KRW-A' }]; assert.match(e.codeNo('KRW-A'), /이미 보유/); e.st.positions = [];
  e.buyN = 1; assert.match(e.codeNo('KRW-A'), /매수 주문이 도는 중/); e.buyN = 0;
  e.st.kill = true; assert.match(e.codeNo('KRW-A'), /새 매수 멈춤/); e.st.kill = false;
  e.block = () => '하루 손실 한도'; assert.equal(e.codeNo('KRW-A'), '하루 손실 한도');
  assert.match(read('app/js/engine.js'), /if \(market && this\.codeIn === market\) return/);
});

test('📦 v204 연결: 진짜 엔진에 붙음 · tick 한 줄 · 📋 현황판 줄 · SW 목록(pt-v198 그대로) · README', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  for (const f of ['v204Tick', 'v204Lines', 'ulNotices', 'gridTick', 'baTick', 'paceMin', 'waitCap', 'tp3Act', 'tp3Init', 'codeBuy']) assert.equal(typeof e[f], 'function', f);
  const ls = e.v204Lines(); assert.ok(ls.some(t => /^📢 상장 공지 매매/.test(t))); assert.ok(ls.some(t => /^📦 박스 매매/.test(t))); assert.ok(ls.some(t => /^🚀 BTC 급등/.test(t))); assert.ok(ls.some(t => /^⏱ 회의 간격/.test(t))); assert.ok(ls.some(t => /^🧪 싼 모델/.test(t)));
  assert.match(read('app/js/engine.js'), /try \{ this\.v204Tick\?\.\(\); \} catch/);
  assert.match(read('app/js/main.js'), /imBoardHtml\(\) \+ v204Html\(\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.179';$/m);
  for (const f of ['tp3', 'codebuy', 'uplist', 'grid', 'btcalt', 'flow', 'pace', 'cheapsh', 'v204']) assert.match(sw, new RegExp(`'js/${f}\\.js'`), f);
  const md = read('app/README.md'); assert.match(md, /## 📦 v204/); for (const k of ['📢 업비트 상장 공지 매매', '📦 박스권 그리드', '🚀 BTC 급등 → 알트 묶음', '🌊 실시간 체결 강도', '⏱ 바쁜 시간 회의 배분', '🧪 분석 직원 싼 모델 그림자', '📈 분할 익절 3단계', '⏳ 대기 작전 동시 여러 개']) assert.ok(md.includes(k), k);
});

// ── 🔧 v204 검사 뒤 손봄 ──────────────────────────────────────────────
test('🔧 📢 공지 해석: 마켓 이름 기호(BTC·ETH 등) 안 삼 · 피싱·사칭 경고 아님 · 처음 올린 시각 먼저', () => {
  assert.deepEqual(UL.ulSyms('[거래] 비트코인(BTC) 마켓 디지털 자산 추가 (ABC)'), ['ABC']);
  assert.deepEqual(UL.ulSyms('[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가'), ['IOTX']);
  assert.deepEqual(UL.ulSyms('[거래] 원화 마켓 디지털 자산 추가 (ETH, ABC)'), ['ABC']);
  for (const t of ['[안내] 신규 거래지원 사칭 피싱 주의 (XYZ)', '[안내] 신규 거래지원 관련 사기 경고 (XYZ)', '[거래] 디지털 자산 추가 (XYZ) 입금 안내']) assert.equal(UL.ulKind(t), null, t);
  const j = { data: { notices: [{ id: 7, title: '[거래] 원화 마켓 디지털 자산 추가 (ABC)', listed_at: new Date(T0 - 60e3).toISOString(), first_listed_at: new Date(T0 - 3 * 86400e3).toISOString() }] } };
  assert.equal(UL.ulParse(j)[0].at, T0 - 3 * 86400e3, '고친 공지는 처음 시각');
});

test('🔧 📢 공지 직전 가격 기준 · 공지 뒤 이미 터지고 되돌아옴 → 안 삼 · 빈 봉 · tick 안 막음', async () => {
  const at = T0 - 5 * 60e3; // 11:55 KST
  const bar = (mm, c, h = c) => ({ t: `2026-12-22T11:${String(mm).padStart(2, '0')}:00`, close: c, high: h });
  // 공지 전 11:40 봉(빈 봉 뒤) → 기준 100
  const xs = [bar(30, 100), bar(40, 100), bar(55, 120, 130), bar(58, 107)];
  assert.deepEqual(UL.ulMove(xs, 107, at), { up: 7, peak: 30 });
  assert.equal(UL.ulMove([bar(56, 100)], 100, at), null, '공지 전 봉 없음');
  mem.clear();
  const raw = [30, 40, 55, 58].map((mm, i) => ({ candle_date_time_kst: `2026-12-22T11:${mm}:00`, opening_price: 100 * PXK, high_price: [100, 100, 130, 107][i] * PXK, low_price: 100 * PXK, trade_price: [100, 100, 120, 107][i] * PXK, candle_acc_trade_price: 1, candle_acc_trade_volume: 1 }));
  const x = eng({ api: { warnings: async () => [], orderbook: async () => book(107, 106.9), candles: async () => raw } });
  const r = await x.e.ulNotices(NOTE(9, '[거래] 원화 마켓 디지털 자산 추가 (ABC)', -5), T0);
  assert.equal(x.bought.length, 0); assert.match(r[0].r, /\+30% 까지 갔다 내려옴/);
  // tick 안 막음: 도는 중이면 다음에
  mem.clear();
  let rel; const y = eng({ api: { warnings: () => new Promise(res => { rel = res; }), orderbook: async () => book(100, 99.9), candles: async () => c1(15, 99) } });
  const p1 = y.e.ulKick(NOTE(10, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0);
  assert.ok(p1); assert.equal(y.e.ulKick(NOTE(10, '[거래] 원화 마켓 디지털 자산 추가 (ABC)'), T0), null, '도는 중');
  await new Promise(r2 => setTimeout(r2, 0)); rel([]); await p1;
  assert.equal(y.bought.length, 1); assert.equal(y.e.ulP, null);
});

test('🔧 📦 닫힌 봉으로만 상자 · 지지선 깨지는 봉에서 안 삼 · 시간 손실 뒤에도 6시간 금지', async () => {
  const bx = box15().map((b, i) => ({ ...b, t: `2026-12-22T0${Math.floor(i / 4)}:${String((i % 4) * 15).padStart(2, '0')}:00` }));
  const now = Date.parse('2026-12-22T06:05:00+09:00');
  const live = [...bx, { t: '2026-12-22T06:00:00', open: 100.2, high: 100.2, low: 99.7, close: 99.76 }];
  assert.equal(GR.gridClosed(live, now).length, 24, '만들어지는 봉 뺌');
  assert.equal(GR.gridClosed(live.map(b => ({ ...b, t: undefined })), now).length, 24, '시각 모르면 마지막 뺌');
  const b = GR.gridBox(GR.gridClosed(live, now), 0.2);
  assert.equal(b.lo, 100); assert.match(GR.gridPlan(b, 99.76, 0.2, 3).no, /상자 아래/);
  mem.clear();
  const { e } = eng();
  J.logTrade({ at: new Date(T0 - 60e3).toISOString(), pid: 'q1', market: 'KRW-Q', name: '큐', pnl: -50, pct: -0.4, why: 'time', via: 'grid', mode: 'dry' });
  e.gridBans(T0); assert.ok(e.gridG().ban['KRW-Q'] > T0, '시간 손실도 금지');
  assert.match(read('app/js/grid.js'), /gridBox\(gridClosed\(normCandles/);
});

test('🔧 🤖 코드 매수 중이면 결재·선발대·✂ 가 기다림 · 🧨 진짜 하락 안 삼', async () => {
  const { e } = eng();
  e.codeIn = 'KRW-A'; setTimeout(() => { e.codeIn = null; }, 30);
  assert.equal(await e.codeDone(), true);
  e.codeIn = 'KRW-A'; assert.equal(await e.codeDone(40), false); e.codeIn = null;
  const src = read('app/js/engine.js');
  assert.equal((src.match(/if \(this\.codeIn && !\(await this\.codeDone\(\)\)\)/g) || []).length, 3);
  const SU = await import('../../app/js/setups.js');
  const x = eng({ fastRd: async () => T0 + 60e3 });
  x.e.cfg.chartScalp = 'on';
  assert.ok(SU.suOn(x.e.cfg)); { const r = await x.e.codeBuy({ m: 'KRW-A', px: 100, stopPct: 1, targetPct: 2, via: 'grid', tag: '📦' }, T0); assert.match(r.no, /진짜 하락/); assert.equal(x.bought.length, 0); }
});

test('🔧 🧪 되돌린 뒤 예전 줄로 바로 다시 안 바꿈 · 둘 다 0 은 안 셈 · 결과 표본 최소', () => {
  const rows = n => Array.from({ length: n }, (_, i) => ({ at: T0 + i, ok: true, n: 2, out: { e: 0, c: i < 5 ? 1 : 0 } }));
  const st = { rows: rows(40) };
  assert.equal(CS.csDecide(st, T0 + 100), 'on');
  st.rows.push(...Array.from({ length: 20 }, (_, i) => ({ at: T0 + 200 + i, ok: false, n: 2, sw: 1 })));
  assert.equal(CS.csDecide(st, T0 + 300), 'off');
  assert.equal(CS.csDecide(st, T0 + 400), null, '예전 줄로 다시 안 바꿈');
  st.rows.push(...rows(40).map(r => ({ ...r, at: r.at + 500 })));
  assert.equal(CS.csDecide(st, T0 + 600), 'on', '되돌린 뒤 새 줄 40개');
  const z = CS.csCompare({ items: [{ market: 'KRW-A', score: 0 }, { market: 'KRW-B', score: 0.1 }] }, { items: [{ market: 'KRW-A', score: 0 }, { market: 'KRW-B', score: -0.2 }] }, 'NOVA');
  assert.deepEqual([z.ok, z.n, z.r], [false, 0, null], '0 대 0 은 일치 아님');
  const few = { rows: Array.from({ length: 40 }, (_, i) => ({ at: T0 + i, ok: true, n: 2, out: { e: 0, c: 0 } })) };
  assert.equal(CS.csDecide(few, T0 + 99), null, '결과 표본 모자람');
  const zero = { rows: [...Array.from({ length: 40 }, (_, i) => ({ at: T0 + i, ok: false, n: 0, out: { e: 0, c: 0 } })), ...rows(40)] };
  assert.equal(CS.csDecide(zero, T0 + 99), 'on', 'n=0 줄은 안 셈');
});

test('🔧 ⏱ 회의 배분: 회의가 열릴 수 있던 시간만 셈 (앱 꺼짐·매매 시간 밖 안 셈)', () => {
  mem.clear();
  let phase = 'trade';
  const e = { ...PA.methods, cfg: { ...CFG(), analysisEveryMin: 15, meetPace: 'on' }, st: { kill: false, lastCycle: 0 }, polls: [], ph: () => ({ phase }) };
  e.paceTick(T0); e.paceTick(T0 + 30e3); assert.ok(Math.abs(e.paceG().act - 0.5) < 1e-9);
  e.paceTick(T0 + 3 * 3600e3); assert.ok(Math.abs(e.paceG().act - 1.5) < 1e-9, '앱 꺼진 3시간은 1분만');
  phase = 'off'; e.paceTick(T0 + 3 * 3600e3 + 30e3); assert.ok(Math.abs(e.paceG().act - 1.5) < 1e-9, '매매 시간 밖');
  e.paceP = 0.99; const g = e.paceG(); g.n = 3; g.act = 15;
  assert.equal(e.paceMin(15, T0 + 4 * 3600e3), 15, '15분 동안 3번이면 많음');
  g.act = 120; assert.ok(e.paceMin(15, T0 + 4 * 3600e3) < 15);
});

test('🔧 🌊 같은 체결을 다시 받으면 한 번만 · 🚀 채점은 산 뒤 봉만', () => {
  const e = { ...I.methods, cfg: { ...CFG(), instantMeet: 'on' } };
  const t = { market: 'KRW-Z', price: 100, vol: 1, ab: 'BID', ts: T0 - 1000 };
  e.imFlowPush(t, T0); e.imFlowPush(t, T0 + 500); e.imFlowPush({ ...t, ts: T0 }, T0 + 600);
  assert.equal(e.imFl['KRW-Z'].length, 2);
  assert.match(read('app/js/btcalt.js'), /Date\.parse\(b\.t \+ '\+09:00'\) >= at\);/);
});
