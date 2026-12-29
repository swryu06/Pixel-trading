// 📐🔁⏳🪙🆕 v203 거래 늘리기 5가지: 1분봉·15분봉 자리 · 익절 뒤 재진입 · 대기 작전 갱신 · 거래대금 하위 코인 · 신규 상장 감시
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/setups.js');
const BSm = await import('../../app/js/buystr.js'); BSm.bsSet({ buyStrength: 'safe' });
const TF = await import('../../app/js/setupstf.js');
const TH = await import('../../app/js/thincoin.js');
const L = await import('../../app/js/listing.js');
const R = await import('../../app/js/reentry.js');
const W = await import('../../app/js/waitfresh.js');
const CB = await import('../../app/js/codebuy.js'); // 🔀 v204 합침: codeNo·codeBuy 는 codebuy.js 한 길
const { memKV } = await import('../../app/js/chartcache.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 가짜 봉 (v195 시험과 같은 모양) ─────────────────────────────────────────
const NOW = Date.parse('2026-12-02T12:00:00+09:00');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const K = (o, h, l, c, v = 100) => [o, h, l, c, v];
const trend = (n, p0, drift, v = 100, wig = 0.15) => { const out = []; let p = p0; for (let i = 0; i < n; i++) { const o = p, c = p * (1 + drift / 100 + (wig / 100) * Math.sin(i * 1.7)); out.push([o, Math.max(o, c) * 1.001, Math.min(o, c) * 0.999, c, v]); p = c; } return out; };
// 🎯 v228.118 빗썸 실제 호가 표: 100원대는 1원 칸(1%) → 호가 3칸 거르기에 걸려 3000원대로
const pbSpec = () => { const a = trend(380, 3000, 0.05, 100, 0.08); let p = a.at(-1)[3]; const d = trend(4, p, -0.08, 80, 0.02); p = d.at(-1)[3]; return [...a, ...d, K(p, p * 1.003, p * 0.9975, p * 1.0028, 150)]; };
// 마지막 봉이 NOW 직전에 닫히게
const bars = (spec, u = 5, end = NOW) => spec.map(([o, h, l, c, v], i) => ({ t: kst(end - (spec.length - i) * u * 60e3), open: o, high: h, low: l, close: c, value: v }));
// 믿을 만한 성적: 다른 코인 5개 × id 30번 평균 m · 기준선 0
const statsFor = (u, ids, m = 0.6) => { const coins = {}; for (let k = 0; k < 6; k++) { const x = { at: NOW, v: 999 }, a = {}; for (const id of ids) a[id] = [30, 20, 30 * m, 30 * m + 3, 3, -0.5]; a._b = [30, 15, 0, 3, 3, -0.5]; x[`u${u}`] = a; coins[`KRW-C${k}`] = x; } return { coins }; };

test('📐 이름: pb@1m · pb@15m 이 SU_KO 에 · tfId/tfOf/tfBase', () => {
  assert.equal(TF.tfId('pb', 15), 'pb@15m'); assert.equal(TF.tfOf('pb@1m'), 1); assert.equal(TF.tfOf('pb'), 5); assert.equal(TF.tfBase('sq@15m'), 'sq');
  for (const id of U.SU_IDS) { assert.ok(U.SU_KO[`${id}@1m`].includes('1분봉')); assert.ok(U.SU_KO[`${id}@15m`].includes('15분봉')); }
  assert.equal(U.SU_KO.pb, '📈 눌림 반등', '예전 이름 그대로');
  assert.match(U.suLine({ id: 'pb@15m', tf: 15, st: { n: 40, w: 60, m: 0.3 }, ev: 0.2 }), /15분 1년 60%/);
  assert.match(U.suLine({ id: 'pb', st: { n: 40, w: 60, m: 0.3 }, ev: 0.2 }), /5분 90일 60%/, '5분봉은 예전 글');
});

test('📐 15분봉 자리: 믿을 만한 성적(코인 5개·100번↑)일 때만 · 기준선 빼고 · 비용 차이 뺌 · 손절은 한도 안', () => {
  const b = bars(pbSpec(), 15), ids = U.detectAt(...(() => { const C = U.colsOf(b, 15, NOW), I = U.prep(C); return [C, I, C.n - 1]; })()).map(x => x.id);
  assert.ok(ids.includes('pb'), `눌림 반등 (${ids})`);
  assert.equal(TF.liveSetupTF(b, 15, { at: NOW, st: { coins: {} }, market: 'KRW-X' }), null, '성적 없음 → 안 씀');
  const st = statsFor(15, ids), su = TF.liveSetupTF(b, 15, { at: NOW, st, market: 'KRW-X', rt: 0.18 });
  assert.ok(su && su.id.endsWith('@15m') && su.tf === 15 && su.trusted, JSON.stringify(su?.id));
  assert.ok(su.ev > 0 && su.stopPct >= 0.5 && su.stopPct <= 1.2 && su.stopPx < su.price, `${su.ev} ${su.stopPct}`);
  const su2 = TF.liveSetupTF(b, 15, { at: NOW, st, market: 'KRW-X', rt: 0.5 });
  assert.ok(su2.ev < su.ev, '비용이 크면 그만큼 뺌');
  assert.equal(TF.liveSetupTF(b, 15, { at: NOW, st: { ...st, leak: { at: 1 } }, market: 'KRW-X' }), null, '🔭 엿보기 걸림 → 안 씀');
  const e = TF.evStatU(st, 'KRW-X', 'pb', ['u15']);
  assert.equal(e.trusted, true); assert.equal(e.coinOk, false, '이 코인 표본 없음');
});

test('📐 고르기: 5분봉보다 기대 수익이 높을 때만 바꿈 · 🧨 5분봉 진짜 하락이면 그대로 · 성적 없으면 5분봉', () => {
  const s5 = { id: 'pb', ev: 0.2 }, a = { id: 'bo@15m', ev: 0.3 }, b = { id: 'pb@1m', ev: 0.5 };
  assert.equal(TF.tfBest(s5, [a, b]).id, 'pb@1m');
  assert.deepEqual(TF.tfBest(s5, [a, b]).alt5, { id: 'pb', ev: 0.2 });
  assert.equal(TF.tfBest(s5, [{ id: 'x@15m', ev: 0.1 }]), s5);
  assert.equal(TF.tfBest({ id: null, rd: { until: 1 } }, [b]).rd.until, 1, '🧨');
  assert.equal(TF.tfBest(null, [null, { id: 'q@1m', ev: null }]), null);
  assert.equal(TF.tfBest({ id: null, ev: null, far: [1] }, [a]).id, 'bo@15m');
});

test('📐 1분봉은 받을 코인(보유·후보·신규 상장) · 급등 코인만 · 1분에 6번까지 · 15분봉은 요청 0', async () => {
  TF._tfReset(); TF.setTf1Want(['KRW-A']);
  const calls = []; const api = { candles: async (m, u) => { calls.push([m, u]); return []; } };
  const su5 = { id: 'pb', ev: 0.1 };
  assert.equal(await TF.tfPick(su5, { api, market: 'KRW-B', c15: [], now: NOW }), su5);
  assert.equal(calls.length, 0, '받을 코인 아님 → 1분봉 안 받음');
  await TF.tfPick(su5, { api, market: 'KRW-A', c15: [], now: NOW });
  assert.deepEqual(calls, [['KRW-A', 1]]);
  for (let i = 0; i < 10; i++) await TF.tfPick(su5, { api, market: 'KRW-H', hot: true, now: NOW + 1000 });
  assert.equal(calls.length, 6, '1분에 6번까지');
  await TF.tfPick(su5, { api, market: 'KRW-A', now: NOW + 61e3 });
  assert.equal(calls.length, 7, '1분 지나면 다시');
  TF._tfReset();
});

test('📐 1분봉 30일 저장소: 1분봉만 받음 · 8개 넘으면 원하지 않는 코인부터 지움 · 20일치↑만 셈', async () => {
  const kv = memKV(), cc = new TF.TfCache({ kv });
  await cc.init();
  const j = cc.pick(['KRW-A'], NOW);
  assert.equal(j.u, 1); assert.equal(j.days, 30); assert.equal(j.p.kind, 'new');
  const idx = {}; for (let k = 0; k < 14; k++) idx[`KRW-${k}|1`] = { m: `KRW-${k}`, u: 1, n: 10, ch: [1], at: k };
  cc.idx = idx; await kv.putMany({ 'KRW-0|1|1': { n: 1 } });
  const gone = await cc.trim(['KRW-0'], NOW);
  assert.deepEqual(gone.sort(), ['KRW-1', 'KRW-2', 'KRW-3', 'KRW-4', 'KRW-5', 'KRW-6'], '원하는 KRW-0 은 남김');
  assert.ok(!cc.idx['KRW-1|1'] && cc.idx['KRW-0|1']);
  const st = { coins: { 'KRW-3': { at: NOW, v: TF.TF.ver, n1: 10 } } };
  cc.idx = { a: { m: 'KRW-3', u: 1, n: 30000 }, b: { m: 'KRW-4', u: 1, n: 30000 }, c: { m: 'KRW-5', u: 1, n: 5000 } };
  assert.equal(TF.tfDue(cc, st, NOW), 'KRW-4', '안 센 코인 · 봉 모자란 코인(몇 시간~며칠 치)은 빼고');
});

test('🪙 거래대금 하위 코인: 낮은 바닥 · 호가 0.15% · 1~3호가 깊이 ≥ 살 금액×5 · 최대 5개 · 이미 풀에 있으면 뺌', () => {
  const ob = { orderbook_units: [1, 2, 3].map(k => ({ ask_price: 100 + k, ask_size: 100, bid_price: 100 - k, bid_size: 50 })) };
  assert.equal(Math.round(TH.depthOf(ob)), Math.round((99 + 98 + 97) * 50), '얕은 쪽(매수)');
  assert.equal(TH.depthOf({ orderbook_units: [ob.orderbook_units[0]] }), 0, '3호가 모자람 → 0');
  assert.equal(TH.thinLow(3e8), 1.5e8); assert.equal(TH.thinLow(1e9), 3e8); assert.equal(TH.thinLow(1e8), 5e7, '문턱 1억이어도 빈 목록 아님');
  const cfg = { capitalKRW: 1e6, maxPositionPct: 30 }, order = TH.thinOrder(cfg);
  assert.equal(order, 300000, '자본 × 2 × 한도 × 0.5 (sizePlan 의 가장 큰 값)');
  const t = (m, v) => ({ market: m, acc_trade_price_24h: v });
  const tradable = [t('KRW-BIG', 5e9), t('KRW-A', 2.9e8), t('KRW-B', 2e8), t('KRW-C', 1.6e8), t('KRW-D', 1e8), ...Array.from({ length: 8 }, (_, i) => t(`KRW-E${i}`, 2.5e8))];
  const spreads = { 'KRW-A': 0.1, 'KRW-B': 0.2, 'KRW-C': 0.1, 'KRW-D': 0.05 }, depth = { 'KRW-A': 1.6e6, 'KRW-B': 1e7, 'KRW-C': 1e6, 'KRW-D': 1e7 };
  for (let i = 0; i < 8; i++) { spreads[`KRW-E${i}`] = 0.1; depth[`KRW-E${i}`] = 1e7; }
  const got = TH.thinPick(tradable, { floor: 3e8, spreads, depth, order, pool: ['KRW-E0'] });
  assert.ok(got.includes('KRW-A'), '깊이 160만 ≥ 150만');
  assert.ok(!got.includes('KRW-B'), '호가 0.2%');
  assert.ok(!got.includes('KRW-C'), '깊이 100만 < 150만');
  assert.ok(!got.includes('KRW-D'), '낮은 바닥 1.5억 아래');
  assert.ok(!got.includes('KRW-BIG') && !got.includes('KRW-E0'));
  assert.equal(got.length, 5, '최대 5개');
  assert.equal(TH.thinOn({ style: 'scalp' }), true); assert.equal(TH.thinOn({ style: 'scalp', thinCoins: false }), false);
  assert.deepEqual(R.v203Mult({ thin: 1 }), { m: 0.5, why: '🪙 거래대금 하위 코인 ×0.5' });
  assert.equal(R.v203Mult({ listing: 1 }).m, 0.5); assert.equal(R.v203Mult({}), null);
});

test('🆕 신규 상장: 처음엔 다 본 것 · 새 마켓 3일 감시 · 경고 · 사라지면 뺌 · 30분 · 호가 0.3% · 공지 제목', () => {
  const st = { known: [], watch: {} }, mk = ms => ms.map(m => ({ market: m }));
  assert.deepEqual(L.listingStep(st, mk(['KRW-A', 'KRW-B', 'BTC-A']), NOW), []);
  assert.deepEqual(st.known, ['KRW-A', 'KRW-B']);
  assert.deepEqual(L.listingStep(st, mk(['KRW-A', 'KRW-B', 'KRW-NEW', 'KRW-W']), NOW + 60e3, new Set(['KRW-W'])), ['KRW-NEW', 'KRW-W']);
  assert.equal(st.watch['KRW-NEW'].at, NOW + 60e3); assert.equal(st.watch['KRW-W'].warn, 1);
  assert.deepEqual(L.listingStep(st, mk(['KRW-A', 'KRW-B', 'KRW-NEW', 'KRW-W']), NOW + 120e3), [], '두 번째엔 새것 아님');
  assert.deepEqual(L.listingWatchKeys?.(st) ?? Object.keys(st.watch), ['KRW-NEW', 'KRW-W']);
  L.listingStep(st, mk(['KRW-A', 'KRW-B', 'KRW-NEW']), NOW + 3 * 60e3);
  assert.ok(!st.watch['KRW-W'], '목록에서 사라짐 → 뺌');
  L.listingStep(st, mk(['KRW-A', 'KRW-B', 'KRW-NEW']), NOW + 3.1 * 86400e3);
  assert.deepEqual(st.watch, {}, '3일 지남');
  const w = { at: NOW };
  assert.match(L.listingOk(w, { now: NOW + 10 * 60e3, sp: 0.1 }), /30분/);
  assert.match(L.listingOk(w, { now: NOW + 40 * 60e3, sp: 0.4 }), /호가/);
  assert.match(L.listingOk({ ...w, warn: 1 }, { now: NOW + 40 * 60e3, sp: 0.1 }), /유의/);
  assert.equal(L.listingOk(w, { now: NOW + 40 * 60e3, sp: 0.2 }), '');
  assert.deepEqual(L.listingNotice(['[마켓 추가] 아무코인(ABC) 원화 마켓 추가', '[거래지원 종료] 무슨코인(XYZ)', '신규 거래지원 안내 (DEF)']), ['KRW-ABC', 'KRW-DEF']);
  const p = L.listingPlan({ stopPct: 1.0, targetPct: 1.8 }, 0.18);
  assert.equal(p.stopPct, 0.7, '손절 × 0.7'); assert.ok(p.targetPct >= 0.7 * 1.7);
  assert.equal(L.listingPlan({ stopPct: 0.6, targetPct: 1 }, 0.3).stopPct, 0.6, '비용 × 2 아래로는 안 좁힘');
  assert.equal(L.lstOn({ style: 'scalp' }), true); assert.equal(L.lstOn({ style: 'scalp', mode: 'hand' }), false); assert.equal(L.lstOn({ style: 'scalp', newListing: false }), false);
});

// 추세가 이어지는 5분봉 (마지막 봉 거래대금 큼)
const upBars = (end = NOW) => { const a = trend(80, 100, 0.08, 100, 0.03); const p = a.at(-1)[3]; a.push(K(p, p * 1.004, p * 0.999, p * 1.003, 200)); return bars(a, 5, end); };
test('🔁 재진입 조건: 익절로 끝났나 · 판 값 − 0.3 ATR 위 · EMA 오름 · 거래대금 · 하루 2번', () => {
  const pos = { scalp: true, entry: 100, stop: 99 };
  assert.ok(R.reArmable(pos, { pct: 0.8, why: 'target' }));
  assert.ok(R.reArmable(pos, { pct: 0.5, why: 'trailstop' }));
  assert.ok(R.reArmable({ ...pos, partialDone: true }, { pct: 0.4, why: 'stop' }), '절반 익절 뒤 나머지');
  assert.ok(R.reArmable({ ...pos, checked: true }, { pct: 0.2, why: 'stop' }), '올린 손절선에서 +');
  assert.ok(!R.reArmable(pos, { pct: -0.3, why: 'target' }), '손실');
  assert.ok(!R.reArmable(pos, { pct: 0.3, why: 'scalptime' }), '시간 정리');
  assert.ok(!R.reArmable(pos, { pct: 0.3, why: 'stop' }), '처음 손절선');
  assert.ok(!R.reArmable({ ...pos, scalp: false }, { pct: 1, why: 'target' }));
  const b = upBars(), last = b.at(-1).close;
  const ok = R.reCond(b, { price: last, exitPx: last * 1.0005, now: NOW });
  assert.ok(ok.ok, ok.why);
  assert.match(R.reCond(b, { price: last * 0.98, exitPx: last, now: NOW }).why, /ATR/);
  const down = bars(trend(81, 110, -0.08, 100, 0.03), 5, NOW);
  assert.match(R.reCond(down, { price: down.at(-1).close, exitPx: down.at(-1).close, now: NOW }).why, /EMA/);
  const quiet = upBars().map((x, i, a) => (i === a.length - 1 ? { ...x, value: 10 } : x));
  assert.match(R.reCond(quiet, { price: last, exitPx: last, now: NOW }).why, /거래대금/);
  const st = {};
  assert.equal(R.reCount(st, 'KRW-A', NOW), 0); R.reBump(st, 'KRW-A', NOW); R.reBump(st, 'KRW-A', NOW);
  assert.equal(R.reCount(st, 'KRW-A', NOW), 2); assert.equal(R.reCount(st, 'KRW-A', NOW + 86400e3), 0, '다음 날 다시');
  assert.equal(R.codeSize({ krw: 100000, maxLossKRW: 1000 }, 0.5).krw, 50000);
  assert.match(R.codeSize({ krw: 8000, maxLossKRW: 10 }, 0.5).reject, /최소 주문/);
  assert.equal(R.codeSize({ reject: '현금 부족' }, 0.5).reject, '현금 부족');
});

// 가짜 엔진 (reentry · waitfresh · listing 메서드만)
function fakeEng(o = {}) {
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'dry', ...(o.cfg || {}) };
  const said = [], logs = [], bought = [];
  const e = Object.assign({ cfg, said, logs, bought, autoOn: false, scalpAuto: true, prices: {}, names: {},
    st: { positions: [], day: { trades: 0, realized: 0, startEquity: 1e6 }, auto: {}, ...(o.st || {}) },
    ui: { say: (a, t) => said.push(t), fx() {}, popup() {} }, log: t => logs.push(t), save() {}, ph: () => ({ phase: 'trade' }), block: () => o.block || '',
    equity: () => 1e6, unrealized: () => 0, breaker: { recordToolUse() {} },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { bought.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw }; } },
    api: o.api || {} }, R.methods, W.methods, L.methods, CB.methods);
  return e;
}

test('🔁 재진입: 익절 → 60분 감시 → 조건 맞으면 회의 없이 ×0.5 로 삼 · 하루 2번 · 보유·막힘이면 안 삼', async () => {
  S.save('trades', []); S.save(U.SU.key, statsFor(5, ['pb', 'rb', 'sx'])); // 📐 믿을 만한 자리 성적 (재진입은 자리 기대 ≥ 문턱일 때만)
  const b = bars(pbSpec()), last = b.at(-1).close;
  const ob = [{ market: 'KRW-A', orderbook_units: [1, 2, 3].map(k => ({ ask_price: last * (1 + 0.0004 * k), bid_price: last * (1 - 0.0004 * k), ask_size: 1e6, bid_size: 1e6 })) }];
  const api = { candles: async () => b.map(x => ({ candle_date_time_kst: x.t, opening_price: x.open, high_price: x.high, low_price: x.low, trade_price: x.close, candle_acc_trade_price: x.value })), orderbook: async () => ob };
  const e = fakeEng({ api });
  assert.equal(e.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: last * 0.99 }, { pct: 0.9, why: 'target', exit: last }, NOW), true);
  assert.equal(e.reArm({ scalp: true, market: 'KRW-B', name: 'B', entry: 1 }, { pct: -0.2, why: 'stop', exit: 1 }, NOW), false);
  assert.equal(e.st.reArm.length, 1);
  const r = await e.reTick(NOW + 5 * 60e3);
  assert.ok(r?.krw > 0, JSON.stringify(e.logs));
  assert.equal(e.st.positions[0].via, 'reentry'); assert.equal(e.st.positions[0].tag, 'reentry');
  assert.equal(R.reCount(e.st, 'KRW-A', NOW + 5 * 60e3), 1);
  assert.ok(e.said.some(t => /익절 뒤 재진입/.test(t) && /×0.5/.test(t)));
  // 보유 중이면 안 삼
  assert.equal(await e.reTick(NOW + 10 * 60e3), null);
  e.st.positions = [];
  await e.reTick(NOW + 10 * 60e3); assert.equal(R.reCount(e.st, 'KRW-A', NOW), 2);
  e.st.positions = [];
  assert.equal(await e.reTick(NOW + 20 * 60e3), null, '하루 2번까지');
  // 60분 지나면 감시 끝
  const e2 = fakeEng({ api });
  e2.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: 1 }, { pct: 0.5, why: 'target', exit: last }, NOW);
  assert.equal(await e2.reTick(NOW + 61 * 60e3), null); assert.equal(e2.st.reArm.length, 0);
  // 막히면 안 삼 (block) · 직접 주문 · ⚙ 끔
  const e3 = fakeEng({ api, block: '오늘 손실 한도' }); e3.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: 1 }, { pct: 0.5, why: 'target', exit: last }, NOW);
  assert.equal(await e3.reTick(NOW + 60e3), null); assert.equal(e3.bought.length, 0);
  const e4 = fakeEng({ api, cfg: { reentry: false } }); assert.equal(e4.reArm({ scalp: true, market: 'KRW-A', entry: 1 }, { pct: 1, why: 'target' }, NOW), false);
});

test('⏳ 대기 작전 갱신: 새 기다릴 값 (눌림 · 돌파) · 같은 손절·목표 % · 시간 연장 · 최대 2번 · 결재받은 가격은 안 건드림', () => {
  const su = { price: 100, stopPx: 99, stopPct: 1.0 };
  const dip = { kind: 'dip', entry: 98, dropPct: 0.4, scalp: true, setAt: NOW - 30 * 60e3, expiresAt: NOW, plan: { stop_price: 97, target_price: 100 } };
  const nx = W.refreshEntry(dip, su, [], NOW);
  assert.ok(Math.abs(nx.entry - 99.6) < 1e-9 && nx.dropPct === 0.4, JSON.stringify(nx));
  assert.ok(W.refreshEntry({ ...dip, dropPct: 2 }, su, [], NOW).entry >= 99 * 1.003 - 1e-9, '무효선 + 0.3% 위');
  const w = structuredClone(dip), sp0 = (1 - w.plan.stop_price / w.entry), tp0 = w.plan.target_price / w.entry;
  W.applyRefresh(w, nx, NOW, 0.5);
  assert.ok(Math.abs((1 - w.plan.stop_price / w.entry) - sp0) < 1e-9 && Math.abs(w.plan.target_price / w.entry - tp0) < 1e-9, '손절·목표 % 그대로');
  assert.equal(w.expiresAt, NOW + 30 * 60e3); assert.equal(w.rf, 1); assert.equal(w.atrPct, 0.5);
  const b = upBars(), hi = Math.max(...b.slice(-7, -1).map(x => x.high), b.at(-1).high);
  const bo = W.refreshEntry({ kind: 'breakout', entry: 1, upPct: 0.3 }, { price: b.at(-1).close }, b, NOW);
  assert.ok(bo.entry >= b.at(-1).close * 1.001 - 1e-9 && bo.entry <= hi * 1.001 + 1e-9 && bo.upPct > 0, JSON.stringify(bo));
  assert.ok(W.wfAble(dip)); assert.ok(!W.wfAble({ ...dip, approved: true })); assert.ok(!W.wfAble({ ...dip, dw: 1 })); assert.ok(!W.wfAble({ ...dip, rf: 2 })); assert.ok(!W.wfAble({ ...dip, touch: { at: 1 } })); assert.ok(!W.wfAble({ ...dip, scalp: false }));
});

test('⏳ 대기 작전 갱신 (엔진): 자리 없으면 이유 남기고 접음 · ⚙ 끄면 예전 그대로', async () => {
  const flat = Array.from({ length: 200 }, (_, i) => K(100, 100.05, 99.95, 100 + (i % 2 ? 0.01 : -0.01)));
  const b = bars(flat, 5, NOW), api = { candles: async () => b.map(x => ({ candle_date_time_kst: x.t, opening_price: x.open, high_price: x.high, low_price: x.low, trade_price: x.close, candle_acc_trade_price: x.value })) };
  const w = { name: 'A', market: 'KRW-A', kind: 'dip', entry: 99.5, dropPct: 0.5, scalp: true, setAt: NOW - 1800e3, expiresAt: NOW - 1 };
  const e = fakeEng({ api });
  const rf = await e.waitRefresh([w], NOW);
  assert.equal(rf.size, 0); assert.ok(e.logs.some(t => /작전 갱신 안 함/.test(t)), e.logs.join('|'));
  const e2 = fakeEng({ api, cfg: { waitRefresh: false } }); let n = 0; e2.api = { candles: async () => { n++; return []; } };
  assert.equal((await e2.waitRefresh([w], NOW)).size, 0); assert.equal(n, 0, '끄면 봉도 안 받음');
});

test('🆕 신규 상장 길: 30분 안 · 감시 아님 → 요청 0 · 보유·막힘이면 안 삼', async () => {
  mem.delete('listingSeen');
  let n = 0; const api = { orderbook: async () => { n++; return []; }, candles: async () => { n++; return []; } };
  const e = fakeEng({ api });
  e.lstSeen([{ market: 'KRW-A' }], new Set(), NOW);
  e.lstSeen([{ market: 'KRW-A' }, { market: 'KRW-N' }], new Set(), NOW);
  assert.deepEqual(e.lstWatch(NOW), ['KRW-N']);
  assert.ok(e.said.some(t => /새로 상장/.test(t)));
  assert.equal(await e.lstTick(NOW + 10 * 60e3), null); assert.equal(n, 0, '30분 안 → 안 봄');
  const e2 = fakeEng({ api, block: '동시 보유 한도' });
  assert.equal(await e2.lstTick(NOW + 40 * 60e3), null); assert.equal(n, 0, '막히면 요청 0');
  const e3 = fakeEng({ api });
  await e3.lstTick(NOW + 40 * 60e3); assert.ok(n >= 1, '30분 뒤엔 호가부터 봄'); assert.equal(e3.bought.length, 0, '자리 없음 → 안 삼');
});

test('v203 연결: 엔진 · 스캔 · SW · README · 판 안전 그대로', () => {
  const eng = read('app/js/engine.js'), mk = read('app/js/market.js'), sw = read('app/sw.js'), rd = read('app/README.md');
  assert.match(eng, /this\.waitRefresh\?\.\(gone, now\)/);
  assert.match(eng, /this\.reArm\?\.\(pos, trade\)/);
  assert.match(eng, /this\.v203Tick\?\.\(\)/);
  assert.match(eng, /this\.v203Mult\?\.\(res\.pick\)/);
  assert.match(mk, /tfPick\(su,/); assert.match(mk, /thinPick\(tradable/); assert.match(mk, /lstSeenStore\(krw, warned\)/);
  for (const f of ['setupstf.js', 'reentry.js', 'waitfresh.js', 'listing.js', 'thincoin.js']) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(sw, /const V = 'pt-v228.201'/, '버전 그대로');
  assert.match(rd, /v203/);
  for (const f of ['reentry.js', 'listing.js', 'setupstf.js', 'waitfresh.js', 'thincoin.js']) assert.ok(!/broker\.sell|close\(/.test(read('app/js/' + f)), `${f}: 파는 길은 안 건드림`);
});

// ── 🔧 v203 검사 뒤 손봄 ─────────────────────────────────────────────────────
const candApi = (b, ob) => ({ candles: async () => b.map(x => ({ candle_date_time_kst: x.t, opening_price: x.open, high_price: x.high, low_price: x.low, trade_price: x.close, candle_acc_trade_price: x.value })), orderbook: async () => ob });
const obAt = (m, px, size = 1e6) => [{ market: m, orderbook_units: [1, 2, 3].map(k => ({ ask_price: px * (1 + 0.0004 * k), bid_price: px * (1 - 0.0004 * k), ask_size: size, bid_size: size })) }];

test('🔧 1 재진입: 판 값 + 1 ATR 위(급등 꼭대기)는 안 삼 · 📐 자리 없음·성적 없음이면 안 삼', async () => {
  const b = bars(pbSpec()), last = b.at(-1).close;
  assert.match(R.reCond(b, { price: last * 1.03, exitPx: last, now: NOW }).why, /추격/);
  assert.ok(R.reCond(b, { price: last, exitPx: last, now: NOW }).ok);
  S.save(U.SU.key, { coins: {} }); // 성적 없음 → 기대 null
  const e = fakeEng({ api: candApi(b, obAt('KRW-A', last)) });
  e.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: 1 }, { pct: 0.5, why: 'target', exit: last }, NOW);
  assert.equal(await e.reTick(NOW + 5 * 60e3), null); assert.equal(e.bought.length, 0, '자리 성적 없음 → 안 삼');
  S.save(U.SU.key, statsFor(5, ['pb', 'rb', 'sx']));
  const e2 = fakeEng({ api: candApi(b, obAt('KRW-A', last)) });
  e2.broker.buy = async (st, m, krw, px) => ({ uuid: 'u1', qty: krw / (px * 1.001), avg: px * 1.001, cost: krw });
  e2.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: 1 }, { pct: 0.5, why: 'target', exit: last }, NOW);
  assert.ok((await e2.reTick(NOW + 5 * 60e3))?.krw > 0, '믿을 만한 자리 → 삼');
  assert.equal(e2.st.positions[0].su, 'pb');
  // 🔧 11 미끄러짐 기준 = 직전 체결가 · 체결 측정 남김
  assert.ok(e2.st.positions[0].meas?.planPx > 0, '체결 측정');
  const sl = S.load('slips', []).at(-1), ask = obAt('KRW-A', last)[0].orderbook_units[0].ask_price;
  assert.ok(sl && sl.market === 'KRW-A' && Math.abs(sl.pct - +((ask * 1.001 / last - 1) * 100).toFixed(3)) < 1e-9, `직전 체결가 기준 (${sl?.pct})`);
  // 🔧 사기 직전 깊이: 얕으면 안 삼
  const e3 = fakeEng({ api: candApi(b, obAt('KRW-A', last, 1)) });
  e3.reArm({ scalp: true, market: 'KRW-A', name: 'A', entry: 1 }, { pct: 0.5, why: 'target', exit: last }, NOW);
  assert.equal(await e3.reTick(NOW + 5 * 60e3), null); assert.ok(e3.logs.some(t => /깊이/.test(t)), e3.logs.join('|'));
});

test('🔧 2·4 코드 매수 길: 하루 전체 횟수 · 동시 보유 상한 · ⚙ 고른 코인만이면 고른 코인만', () => {
  const e = fakeEng();
  assert.equal(e.codeNo('KRW-A', NOW), '');
  e.st.day.code = R.RE.codeDay; assert.match(e.codeNo('KRW-A', NOW), /코드 매수.*다 씀/); e.st.day.code = 0;
  e.st.positions = [{ market: 'KRW-X', via: 'reentry' }, { market: 'KRW-Y', via: 'newlist' }];
  assert.match(e.codeNo('KRW-A', NOW), /보유는 2개까지/);
  e.st.positions = [{ market: 'KRW-X', via: 'meet' }, { market: 'KRW-Y', via: 'fast' }]; assert.equal(e.codeNo('KRW-A', NOW), '', '다른 길 보유는 안 셈');
  const o = fakeEng({ cfg: { coinMode: 'only', favorites: ['BTC'] } });
  assert.match(o.codeNo('KRW-A', NOW), /고른 코인만/); assert.equal(o.codeNo('KRW-BTC', NOW), '');
  assert.equal(L.lstOn({ style: 'scalp', coinMode: 'only' }), false, '고른 코인만 → 신규 상장 안 삼');
  assert.equal(TH.thinOn({ style: 'scalp', coinMode: 'only' }), false);
});

test('🔧 3 신규 상장: 코인당 하루 1번 · 손절은 그 봉 ATR 아래로 안 좁힘 · 기대 문턱 +0.1% · 스테이블 뺌 · 오래 안 봤으면 다시 기준', () => {
  const st = {}; assert.equal(L.lstCount(st, 'KRW-N', NOW), 0); L.lstBump(st, 'KRW-N', NOW); assert.equal(L.lstCount(st, 'KRW-N', NOW), 1); assert.equal(L.lstCount(st, 'KRW-N', NOW + 86400e3), 0);
  assert.equal(L.listingPlan({ stopPct: 1.0, targetPct: 1.8, atrPct: 0.9 }, 0.18).stopPct, 0.9, 'ATR 0.9% 아래로 안 좁힘');
  assert.equal(L.listingPlan({ stopPct: 1.0, targetPct: 1.8, atrPct: 0.3 }, 0.18).stopPct, 0.7);
  assert.ok(L.LST.maxDay === 1 && L.LST.evAdd > 0);
  const s2 = { known: [], watch: {} }, mk = ms => ms.map(m => ({ market: m }));
  L.listingStep(s2, mk(['KRW-A']), NOW);
  assert.deepEqual(L.listingStep(s2, mk(['KRW-A', 'KRW-USDC', 'KRW-NEW']), NOW + 60e3), ['KRW-NEW'], '스테이블 뺌');
  assert.deepEqual(L.listingStep(s2, mk(['KRW-A', 'KRW-USDC', 'KRW-NEW', 'KRW-Z1', 'KRW-Z2']), NOW + 2 * 86400e3), [], '24시간↑ 못 봄 → 한꺼번에 새 코인 안 됨');
  assert.ok(s2.known.includes('KRW-Z1'));
});

test('🔧 3 신규 상장 길: 오늘 이미 산 코인은 다시 안 봄 (요청 0)', async () => {
  mem.delete('listingSeen');
  let n = 0; const api = { orderbook: async () => { n++; return []; }, candles: async () => { n++; return []; } };
  const e = fakeEng({ api });
  e.lstSeen([{ market: 'KRW-A' }], new Set(), NOW); e.lstSeen([{ market: 'KRW-A' }, { market: 'KRW-N' }], new Set(), NOW);
  L.lstBump(e.st, 'KRW-N', NOW + 40 * 60e3);
  assert.equal(await e.lstTick(NOW + 40 * 60e3), null); assert.equal(n, 0);
});

test('🔧 5 하위·신규 ×0.5: 꼬리표 없는 pick 도 거래대금·감시 목록으로 · 찔끔 바닥도 ×0.5', async () => {
  const cfg = { style: 'scalp' };
  assert.equal(TH.thinFloor(cfg), 3e8); assert.equal(TH.thinFloor({ style: 'scalp', wideScan: false }), 1e8);
  assert.equal(R.v203Mult({ market: 'KRW-T', ticker: { value24hKRW: 2e8 } }, cfg).m, 0.5, '대기 작전 채움 (coinPick) 도');
  assert.equal(R.v203Mult({ market: 'KRW-T', ticker: { value24hKRW: 5e9 } }, cfg), null);
  assert.equal(R.v203Mult({ market: 'KRW-N', ticker: { value24hKRW: 5e9 } }, cfg, ['KRW-N']).m, 0.5);
  const { sizePlan } = await import('../../app/js/risk.js');
  const c = { ...S.DEFAULT_SETTINGS, style: 'scalp' }, base = { price: 100, plan: { stop_price: 99.3, target_price: 101.2, size_pct: 100 }, atrPct: 0.4, cfg: c, equity: 1e6, cash: 1e6, scalp: true };
  const full = sizePlan({ ...base, guardMult: 1 }).krw, half = sizePlan({ ...base, guardMult: 0.25, floorMult: 0.5 }).krw, old = sizePlan({ ...base, guardMult: 0.25 }).krw;
  assert.ok(old >= full * 0.5 - 1, '예전: 바닥이 ×0.5 를 지움'); assert.ok(half < old, `바닥 ×0.5 → 실제로 작아짐 (${half} < ${old})`);
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(v3\?\.m > 0 && v3\.m < 1\) szIn\.floorMult = \(szIn\.floorMult \?\? 1\) \* v3\.m/);
});

test('🔧 6·12 대기 작전 갱신: 처음 값보다 위로 안 쫓음 · 연장 시간은 처음 작전 시간 그대로', async () => {
  const su = { price: 100, stopPx: 99, stopPct: 1.0 };
  const w = { kind: 'dip', entry: 98, dropPct: 0.4, scalp: true, setAt: NOW - 15 * 60e3, expiresAt: NOW };
  const nx = W.refreshEntry(w, su, [], NOW);
  assert.equal(W.noChase(w, nx), false, '99.6 > 98 → 쫓음');
  assert.equal(W.noChase(w, { entry: 97.5 }), true);
  W.applyRefresh(w, { entry: 97.5, dropPct: 0.5 }, NOW); assert.equal(w.expiresAt, NOW + 15 * 60e3); assert.equal(w.rf0.entry, 98);
  W.applyRefresh(w, { entry: 97.4, dropPct: 0.5 }, NOW + 15 * 60e3); assert.equal(w.expiresAt, NOW + 30 * 60e3, '2번째도 15분 (예전 30분)');
  assert.equal(W.noChase(w, { entry: 97.9 }), true, '처음 값(98) 기준'); assert.equal(W.noChase(w, { entry: 98.1 }), false);
  // 엔진: 값이 올라 새 기다릴 값이 처음보다 높으면 접음
  S.save(U.SU.key, statsFor(5, ['pb', 'rb', 'sx']));
  const b = bars(pbSpec()), last = b.at(-1).close, e = fakeEng({ api: candApi(b, []) });
  const w2 = { name: 'A', market: 'KRW-A', kind: 'dip', entry: last * 0.95, dropPct: 0.4, scalp: true, setAt: NOW - 900e3, expiresAt: NOW - 1 };
  assert.equal((await e.waitRefresh([w2], NOW)).size, 0); assert.ok(e.logs.some(t => /위로 쫓지 않음/.test(t)), e.logs.join('|'));
  const w3 = { ...w2, entry: last };
  assert.equal((await e.waitRefresh([w3], NOW)).size, 1, '지금 구조 값이 처음보다 낮으면 갱신');
  assert.ok(w3.entry < last);
});

test('🔧 7 1분봉 성적: 20일치↑ 코인만 · 회의 길은 늦게 사는 만큼 깎음 · 5분봉보다 +0.05%↑일 때만 바꿈', () => {
  S.save(TF.TF.key, ({ coins: { 'KRW-A': { n1: 500, u1: {} }, 'KRW-B': { n1: 30000, u1: {} } }, leak: { at: 1 } }));
  const s = TF.tfState(); assert.deepEqual(Object.keys(s.coins), ['KRW-B']); assert.ok(s.leak, '엿보기 걸림 표시 유지');
  S.save(TF.TF.key, { coins: {} });
  assert.equal(TF.tfBest({ id: 'pb', ev: 0.2 }, [{ id: 'pb@1m', ev: 0.24 }]).id, 'pb', '+0.04% 는 안 바꿈');
  assert.equal(TF.tfBest({ id: 'pb', ev: 0.2 }, [{ id: 'pb@1m', ev: 0.26 }]).id, 'pb@1m');
  const l = TF.lag1({ id: 'pb@1m', ev: 0.4, atrPct: 0.3 }); assert.equal(l.ev, 0.25); assert.equal(l.lag, 0.15);
  assert.equal(TF.lag1({ id: 'pb@1m', ev: 0.4 }).ev, 0.35, '최소 0.05%');
  assert.match(read('app/js/setupstf.js'), /suLook\(\{ \.\.\.S, u: 1 \}/, '🔭 1분봉 엿보기 검사');
});

test('🔧 9·10 연결: 하위 코인 호가를 낮은 바닥까지 받음 · checkWaits 는 기다린 뒤 목록을 다시 읽음', () => {
  const mk = read('app/js/market.js'), eng = read('app/js/engine.js');
  assert.match(mk, /thinLow\(thinFloor\(cfg\)\)/);
  assert.match(eng, /if \(gone\.length && !this\.block\(ph\)\)/);
  assert.match(eng, /ws = this\.st\.waits \|\| \[\]; gone = gone\.filter\(w => ws\.includes\(w\)\)/);
  assert.equal(TH.thinPick([{ market: 'KRW-T', acc_trade_price_24h: 7e7 }], { floor: 1e8, spreads: { 'KRW-T': 0.1 }, depth: { 'KRW-T': 1e9 }, order: 1e5 }).length, 1, '문턱 1억이어도 작동');
});
