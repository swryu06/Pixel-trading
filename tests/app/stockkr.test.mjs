// 🇰🇷 v228.183 국내 4칸 (stockkr.js) — 돌파 진입·15:20 청산 · 스윙 시가 신호 · skipped_insufficient_cash · 월 리밸런싱 한 번 ·
//  원화/달러 분리 · 실전 → 그림자 대신 · 휴장 쉼 · 주문 한도 · 주문 번호 'ptk-' (서버 쪽은 tests/server/tosskr.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const K = await import('../../app/js/stockkr.js');
const M = await import('../../app/js/stockmock.js');
const CTL = await import('../../app/js/stocklivectl.js');
const { TOSS, TOSS_KR, tossGuard, tossGuardKR } = await import('../../server/toss.mjs');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const D = '2026-12-29'; // 화요일
const at = (hm, d = D) => { const [y, mo, dd] = d.split('-').map(Number), [h, mi] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, dd, h - 9, mi); };
const memIO = () => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? structuredClone(m.get(k)) : d), save: (k, v) => { m.set(k, structuredClone(v)); } }; };
const back = (d, n) => { const t = new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5); return t.toISOString().slice(0, 10); };
// 일봉 (오래된 것 → 새 것 · 오늘 앞 날짜만): closes 끝이 어제
const mkBars = (closes, d = D, rng = 200) => closes.map((c, i) => ({ d: back(d, closes.length - i), o: c, h: c + rng / 2, l: c - rng / 2, c }));
const flat = (c, n = 30, rng) => mkBars(Array(n).fill(c), D, rng);
const crossUp = () => mkBars([...Array(28).fill(100), 99, 110], D, 4); // 그제 20MA 아래 → 어제 위
const below = () => mkBars([...Array(28).fill(100), 101, 90], D, 4); // 어제 20MA 아래
const BARS = () => ({ '091160': flat(10000, 30, 200), '229200': crossUp(), '069500': flat(100, 30, 4), '042700': flat(100000, 30, 4000) });
// 가짜 토스 (국내 길만 · 시장가는 바로 체결)
function fakeKr({ srv = true, krw = 1e6, closed = false, bars = BARS(), px = {}, snapOk = true } = {}) {
  const F = { srv, krw, closed, bars, px: { '091160': 10000, '229200': 110, '069500': 100, '042700': 100000, ...px }, calls: [], orders: new Map(), snapOk };
  F.fn = async (op, a) => {
    F.calls.push([op, a]);
    if (op === 'krSnap') return F.snapOk ? { ok: true, krw: F.krw, srv: F.srv, hold: [], mkt: F.closed ? { ok: false, open: false, closed: true, why: '오늘 국내 휴장' } : { ok: true, open: true, closed: false, why: '' }, n: 0 } : { ok: false, why: '토스 키 없음 (sudo pt-keys)' };
    if (op === 'krCandles') return { ok: true, sym: a.sym, bars: F.bars[a.sym] || [] };
    if (op === 'krPrices') return { ok: true, px: { ...F.px } };
    if (op === 'krOrder') { if (!F.orders.has(a.cid)) F.orders.set(a.cid, { ...a, id: 'o' + (F.orders.size + 1), fillPx: F.px[a.sym] }); return { ok: true, orderId: F.orders.get(a.cid).id }; }
    if (op === 'krGet') { const o = F.orders.get(a.cid); return o ? { ok: true, status: 'FILLED', filledQty: o.qty, avgPx: o.fillPx, comm: 5, tax: o.side === 'SELL' && o.sym === '042700' ? Math.round(o.fillPx * o.qty * 0.002) : 0 } : { ok: false, none: true, why: '이 앱 주문 아님' }; }
    return { ok: false, why: '없는 일' };
  };
  return F;
}
function mk({ cfg = { krTeam: 'shadow' }, F = fakeKr(), io = memIO() } = {}) {
  const T = { t: at('08:50') }, tgs = [], visits = [];
  const R = K.makeStockKr({ io, cfg: () => cfg, writer: () => true, tossRun: F.fn, tg: (x, k) => { tgs.push([k, x]); return true; }, onVisit: x => visits.push(x), now: () => T.t });
  const step = async hm => { T.t = at(hm, T.d || D); return R.step(); };
  return { R, F, io, T, tgs, visits, step, st: () => io.m.get(K.KR_KEY) };
}

test('🇰🇷 규칙 값: 35:25:15:25 · 시드 50만 · A K0.6/K0.5 · B +10/−5 · +7/−3.5 · 한미반도체만 거래세 0.20% · krbot 설정과 같음', () => {
  const j = JSON.parse(read('krbot/config/settings_kr.json'));
  assert.equal(K.KR.seed, j.seed_krw);
  for (const s of j.sleeves) {
    const x = K.KR.sleeves.find(y => y.t === s.ticker); assert.ok(x, s.ticker);
    assert.equal(x.w, s.weight); assert.equal(x.tax, s.sell_tax_pct);
    if (s.strategy.type === 'breakout') { assert.equal(x.type, 'A'); assert.equal(x.k, s.strategy.k); assert.equal(x.maFilter, s.strategy.ma20_filter); }
    else { assert.equal(x.type, 'B'); assert.equal(x.tp, s.strategy.take_profit_pct); assert.equal(x.sl, s.strategy.stop_loss_pct); }
  }
  assert.equal(K.KR.feePct, j.costs.fee_side_pct); assert.equal(K.KR.slipPct, j.costs.slippage_side_pct);
  assert.equal(K.KR.maxN, j.limits.max_orders_per_day); assert.equal(K.KR.ordMaxKRW, j.limits.max_order_krw);
  assert.equal(K.KR.sleeves.reduce((a, s) => a + s.w, 0), 1);
  assert.equal(K.krQty(175000, 10150), Math.floor(175000 / (10150 * 1.0005 * 1.00015)));
});

test('🇰🇷 A 돌파: 목표가 = 시가 + 전일 범위 × K → 넘으면 하루 한 번 매수 · 15:20 전량 매도 (그림자)', async () => {
  const H = mk();
  assert.equal(await H.step('08:40'), 'idle', '08:45 전엔 쉼');
  assert.equal(await H.step('08:50'), 'shadow');
  const p = H.st().day.prep['091160']; assert.equal(p.range, 200);
  await H.step('09:01'); // 시가 10000 → 목표 10120
  assert.equal(H.st().bk.shadow.dd.sl['091160'].target, 10120);
  H.F.px['091160'] = 10100; await H.step('09:30'); assert.equal(H.st().bk.shadow.sl['091160'].qty, 0, '목표 아래');
  H.F.px['091160'] = 10150; await H.step('10:00');
  let x = H.st().bk.shadow.sl['091160']; const q = K.krQty(175000, 10150);
  assert.equal(x.qty, q); assert.ok(x.cash > 0 && x.cash < 175000);
  H.F.px['091160'] = 9000; await H.step('10:05'); H.F.px['091160'] = 10300; await H.step('11:00');
  assert.equal(H.st().journal.filter(j => j.t === '091160' && j.ev === 'entry').length, 1, '하루 한 번만');
  await H.step('15:19'); assert.equal(H.st().bk.shadow.sl['091160'].qty, q, '15:20 전엔 들고 있음');
  await H.step('15:20'); x = H.st().bk.shadow.sl['091160'];
  assert.equal(x.qty, 0, '15:20 전량 매도');
  const ex = H.st().journal.find(j => j.t === '091160' && j.ev === 'exit'); assert.equal(ex.tag, 'close_1520'); assert.equal(ex.qty, q); assert.equal(ex.mode, 'shadow');
  assert.ok(H.tgs.some(([, m]) => /^🤖 태민: 🇰🇷 091160/.test(m)) && H.tgs.some(([, m]) => /^📡 지훈: 🇰🇷 091160 .*15:20 청산/.test(m)), '태민 매수 · 지훈 매도 알림');
  assert.ok(H.visits.some(v => /📡 🇰🇷 091160 매도/.test(v)), '지훈 B1 주식 구석 들름');
  assert.equal(await H.step('15:31'), 'shadow'); assert.equal(H.st().day.closed, true); assert.equal(H.st().eq.at(-1).d, D);
  assert.equal(await H.step('15:40'), 'closed');
  assert.ok(!H.F.calls.some(([op]) => op === 'krOrder'), '그림자는 주문 안 냄');
});

test('🇰🇷 B 스윙: 어제 20MA 상향 → 시가 매수 · 20MA 아래 → 시가 매도 · 장중 익절/손절', () => {
  const pu = K.krPrep(crossUp()); assert.equal(pu.above, true); assert.equal(pu.abovePrev, false);
  const pd = K.krPrep(below()); assert.equal(pd.above, false);
  assert.equal(K.krPrep(flat(100, 20)), null, '일봉 21개 필요');
  const b = K.krBook(); const prep = { '229200': pu, '069500': pd, '091160': K.krPrep(flat(10000)), '042700': K.krPrep(flat(100000)) };
  b.sl['069500'].qty = 100; b.sl['069500'].entry = 95; b.sl['069500'].cost = 9500;
  K.krMorning(b, prep, D);
  assert.equal(b.sl['229200'].pend, 'buy_open'); assert.equal(b.sl['069500'].pend, 'sell_open');
  assert.deepEqual(K.krTick(b, prep, { '229200': 110, '069500': 90 }, '08:59', D), [], '장 전엔 아무것도');
  const a = K.krTick(b, prep, { '229200': 110, '069500': 90 }, '09:00', D);
  assert.deepEqual(a.map(x => [x.t, x.side, x.why]), [['229200', 'BUY', 'ma20_cross_up'], ['069500', 'SELL', 'ma20_break']]);
  assert.deepEqual(K.krTick(b, prep, { '229200': 110, '069500': 94 }, '09:01', D).filter(x => x.t !== '091160' && x.t !== '042700'), [], '시가 신호는 한 번');
  // 익절·손절 (매수값 기준)
  const c = K.krBook(); K.krMorning(c, prep, D); c.sl['229200'].pend = null; c.sl['229200'].qty = 10; c.sl['229200'].entry = 100; c.sl['229200'].cost = 1000;
  K.krTick(c, prep, { '229200': 101 }, '09:00', D);
  assert.deepEqual(K.krTick(c, prep, { '229200': 95 }, '10:00', D).map(x => x.why), ['stop_loss']);
  assert.deepEqual(K.krTick(c, prep, { '229200': 110 }, '10:00', D).map(x => x.why), ['take_profit']);
  assert.deepEqual(K.krTick(c, prep, { '229200': 104 }, '10:00', D), []);
  // 069500 은 +7/−3.5
  c.sl['069500'].qty = 10; c.sl['069500'].entry = 100; c.sl['069500'].pend = null;
  assert.deepEqual(K.krTick(c, prep, { '069500': 96.5 }, '10:00', D).map(x => x.why), ['stop_loss']);
  assert.deepEqual(K.krTick(c, prep, { '069500': 107 }, '10:00', D).map(x => x.why), ['take_profit']);
});

test('🇰🇷 B 스윙 하루: 시가 매수 체결 → 장부 · 다음 날 20MA 아래면 시가 매도 (그림자)', async () => {
  const H = mk();
  await H.step('08:50'); await H.step('09:00');
  const x = H.st().bk.shadow.sl['229200']; assert.equal(x.qty, K.krQty(125000, 110)); assert.equal(H.st().journal.find(j => j.t === '229200' && j.ev === 'entry').tag, 'ma20_cross_up');
  H.T.d = '2026-12-30'; H.F.bars['229200'] = mkBars([...Array(28).fill(110), 111, 90], '2026-12-30', 4); H.F.px['229200'] = 91;
  await H.step('08:50'); assert.equal(H.st().bk.shadow.sl['229200'].pend, 'sell_open');
  await H.step('09:00'); assert.equal(H.st().bk.shadow.sl['229200'].qty, 0);
  assert.equal(H.st().journal.filter(j => j.t === '229200' && j.ev === 'exit')[0].tag, 'ma20_break');
});

test('🇰🇷 1주도 못 사면 에러 아님 → skipped_insufficient_cash (칸 현금 · 1주 필요액) · 칸마다 하루 한 번', async () => {
  const H = mk({ F: fakeKr({ px: { '042700': 200000 } }) });
  H.F.bars['042700'] = flat(200000, 30, 8000);
  await H.step('08:50'); await H.step('09:00'); // 목표 = 200000 + 8000*0.5 = 204000
  H.F.px['042700'] = 205000; assert.equal(await H.step('10:00'), 'shadow', '멈추지 않음');
  await H.step('10:01'); await H.step('11:00');
  const sk = H.st().journal.filter(j => j.ev === 'skip' && j.t === '042700');
  assert.equal(sk.length, 1, '하루 한 번');
  assert.equal(sk[0].tag, K.KR_SKIP); assert.equal(sk[0].cash, 125000); assert.equal(sk[0].need, Math.round(K.krNeed1(205000))); assert.equal(sk[0].mode, 'shadow');
  assert.equal(H.st().bk.shadow.sl['042700'].qty, 0);
  const v = K.krView(H.st(), { mode: 'shadow', t: at('11:00') }); assert.equal(v.skips[0].tag, K.KR_SKIP);
  assert.ok(K.krCardSec(v).lines.some(l => /⏭ 12-29 042700 현금 < 1주 \(현금 125,000원 < 1주 205,/.test(l)));
  assert.ok(!H.tgs.some(([k]) => /krblock|krrej/.test(k)), '에러 알림 아님');
});

test('🇰🇷 월 리밸런싱: 매달 첫 거래일 장 전 한 번 · 보유 칸 현금은 그대로', async () => {
  const b = K.krBook(); b.sl['091160'].cash = 300000; b.sl['229200'].cash = 50000; b.sl['229200'].qty = 100; b.sl['069500'].cash = 50000; b.sl['042700'].cash = 100000;
  const det = K.krRebalance(b, '2027-01');
  assert.ok(det && !det['229200'], '보유 칸 빠짐');
  const pool = 450000, ws = 0.35 + 0.15 + 0.25;
  assert.ok(Math.abs(b.sl['091160'].cash - pool * 0.35 / ws) < 1e-6); assert.equal(b.sl['229200'].cash, 50000);
  assert.equal(K.krRebalance(b, '2027-01'), null, '같은 달 두 번 안 함');
  assert.ok(K.krRebalance(b, '2027-02'));
  // 하루 흐름: 첫 날만 rebalance 기록
  const H = mk(); H.T.d = '2027-01-04'; H.F.bars = Object.fromEntries(Object.entries(BARS()).map(([k, v]) => [k, v.map(x => ({ ...x, d: back('2027-01-04', 31 - v.indexOf(x)) }))]));
  await H.step('08:50'); assert.equal(H.st().journal.filter(j => j.ev === 'rebalance').length, 1);
  H.T.d = '2027-01-05'; await H.step('08:50'); assert.equal(H.st().journal.filter(j => j.ev === 'rebalance').length, 1, '다음 날 안 함');
});

test('🇰🇷 🔴 실전: 🧠 아이 검사 → 토스 주문 (ptk- 번호 · 정수 주 · 원화) → 체결 확인 → 장부 · 15:20 매도', async () => {
  const H = mk({ cfg: { krTeam: 'live' } });
  assert.equal(await H.step('08:50'), 'live');
  assert.ok(H.st().bk.live, '실전 장부 시작'); assert.ok(H.tgs.some(([k]) => k === `krstart:${D}`));
  await H.step('09:01'); H.F.px['091160'] = 10150; await H.step('10:00');
  const o = [...H.F.orders.values()].find(x => x.sym === '091160');
  assert.equal(o.cid, 'ptk-261229-091160-B02', '229200 시가 매수가 B01'); assert.equal(o.side, 'BUY'); assert.ok(Number.isInteger(o.qty) && o.qty === K.krQty(175000, 10150)); assert.equal(o.usd, undefined);
  assert.ok(H.st().bk.live.sl['091160'].busy, '체결 기다림');
  await H.step('10:01');
  const lv = H.st().bk.live.sl['091160']; assert.equal(lv.qty, o.qty); assert.equal(lv.busy, null);
  assert.ok(H.st().journal.some(j => j.mode === 'live' && j.ev === 'entry' && j.t === '091160' && j.cid === o.cid));
  await H.step('15:20'); await H.step('15:21');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0);
  const sells = [...H.F.orders.values()].filter(x => x.side === 'SELL' && x.sym === '091160'); assert.equal(sells.length, 1);
  assert.match(sells[0].cid, /^ptk-261229-091160-S\d\d$/);
  assert.ok(H.tgs.some(([, m]) => /^📡 지훈: 🇰🇷 091160 .*🔴 실전/.test(m)));
  assert.ok(!H.tgs.some(([, m]) => /🟢 그림자$/.test(m)), '실전 날엔 그림자 알림 안 감');
  for (const [, a] of H.F.calls.filter(([op]) => op === 'krOrder')) { assert.ok(K.KR_SYMS.includes(a.sym)); assert.ok(TOSS_KR.cidRe.test(a.cid)); assert.ok(!TOSS.cidRe.test(a.cid), '미국 번호 모양 아님'); }
});

test('🇰🇷 관문: 서버 모드 꺼짐 · 원화 부족 · 키 없음 · ⚙ 그림자 → 그날은 그림자 (까닭 기록 · 주문 없음 · 멈추지 않음)', async () => {
  for (const [F, re] of [[fakeKr({ srv: false }), /서버 모드 꺼짐/], [fakeKr({ krw: 300000 }), /원화 부족/]]) {
    const H = mk({ cfg: { krTeam: 'live' }, F });
    assert.equal(await H.step('08:50'), 'shadow');
    assert.match(H.st().day.why, re); assert.equal(H.st().bk.live, null, '실전 장부 안 만듦');
    const fb = H.st().journal.filter(j => j.ev === 'fallback'); assert.equal(fb.length, 1); assert.match(fb[0].why, re);
    assert.ok(H.tgs.some(([k, m]) => /^krfb:/.test(k) && /🟢 그림자/.test(m)));
    H.F.px['091160'] = 10150; await H.step('09:01'); await H.step('10:00'); await H.step('10:30');
    assert.equal(H.st().journal.filter(j => j.ev === 'fallback').length, 1, '까닭 알림 하루 한 번');
    assert.ok(!H.F.calls.some(([op]) => op === 'krOrder'), '실제 주문 없음');
  }
  const H = mk({ cfg: { krTeam: 'live' }, F: fakeKr({ snapOk: false }) });
  assert.equal(await H.step('08:50'), 'nosnap'); assert.match(H.st().day.why, /토스 조회 실패/);
  assert.equal(K.krGate({ mode: 'live', path: true, snap: { ok: false, why: '없는 일' } }).why.includes('서버 프로그램이 예전 것'), true);
  assert.equal(K.krGate({ mode: 'live', path: false }).live, false);
  assert.equal(K.krGate({ mode: 'live', path: true, snap: { ok: true, srv: true, krw: 500000, mkt: { open: true } }, need: 500000 }).live, true);
  assert.equal(K.krGate({ mode: 'shadow', path: true, snap: { ok: true, srv: true, krw: 9e9, mkt: { open: true } }, need: 1 }).live, false);
  const off = mk({ cfg: { krTeam: 'off' } }); assert.equal(await off.step('09:00'), 'off'); assert.equal(off.F.calls.length, 0);
  const noPath = K.makeStockKr({ io: memIO(), cfg: () => ({}), writer: () => true, tossRun: null, now: () => at('10:00') }); assert.equal(await noPath.step(), 'nolive');
  assert.equal(K.krMode({}), 'live', '기본은 실전 (대표님 요청)'); assert.match(read('app/js/store.js'), /krTeam: 'live',/);
});

test('🇰🇷 실전 보유가 있는데 실전이 막힘: 원화 부족이면 매도는 계속 실전으로 · 주문 길이 없으면 🚨 하루 한 번', async () => {
  const H = mk({ cfg: { krTeam: 'live' } });
  await H.step('08:50'); await H.step('09:01'); H.F.px['091160'] = 10150; await H.step('10:00'); await H.step('10:01');
  assert.ok(H.st().bk.live.sl['091160'].qty > 0);
  H.F.krw = 0; H.st(); const s = H.io.m.get(K.KR_KEY); s.day.gateAt = 0; H.io.m.set(K.KR_KEY, s);
  await H.step('15:20'); await H.step('15:21');
  assert.equal(H.st().day.live, false); assert.match(H.st().day.why, /원화 부족/);
  assert.equal(H.st().bk.live.sl['091160'].qty, 0, '매도는 실전으로 계속');
  const H2 = mk({ cfg: { krTeam: 'live' } });
  await H2.step('08:50'); await H2.step('09:01'); H2.F.px['091160'] = 10150; await H2.step('10:00'); await H2.step('10:01');
  H2.F.srv = false; const s2 = H2.io.m.get(K.KR_KEY); s2.day.gateAt = 0; H2.io.m.set(K.KR_KEY, s2);
  await H2.step('11:00'); await H2.step('11:01');
  assert.equal(H2.tgs.filter(([k]) => k === `krstuck:${D}`).length, 1);
});

test('🇰🇷 휴장: 토스 장 달력이 휴장이면 그날은 아무것도 안 함', async () => {
  const H = mk({ cfg: { krTeam: 'live' }, F: fakeKr({ closed: true }) });
  assert.equal(await H.step('08:50'), 'holiday');
  assert.equal(await H.step('10:00'), 'closed');
  assert.ok(!H.F.calls.some(([op]) => ['krCandles', 'krPrices', 'krOrder'].includes(op)));
  assert.equal(H.st().day.holiday, true); assert.equal(H.st().bk.live, null);
  assert.ok(K.krSumLines(H.st(), at('18:00')).some(l => /오늘 휴장/.test(l)));
});

test('🇰🇷 주문 한도: 하루 20건 · 매수 한 건 50만원 · 칸 현금 · 장부 수량 · 정수 주 (아이 + 서버)', async () => {
  const cid = 'ptk-261229-091160-B01', ok = { cid, t: '091160', side: 'BUY', qty: 10, px: 10000 };
  assert.equal(K.krAiCheck(ok, { n: 0, cash: 175000 }).ok, true);
  assert.equal(K.krAiCheck(ok, { n: 20, cash: 175000 }).code, 'count');
  assert.equal(K.krAiCheck({ ...ok, qty: 51 }, { n: 0, cash: 1e7 }).code, 'big');
  assert.equal(K.krAiCheck({ ...ok, qty: 18 }, { n: 0, cash: 175000 }).code, 'cash');
  assert.equal(K.krAiCheck({ ...ok, qty: 1.5 }, { n: 0, cash: 175000 }).code, 'amount');
  assert.equal(K.krAiCheck({ ...ok, side: 'SELL', qty: 5 }, { n: 0, held: 4 }).code, 'sellable');
  assert.equal(K.krAiCheck({ ...ok, t: 'VOO' }, {}).code, 'symbol');
  assert.equal(K.krAiCheck({ ...ok, cid: 'pt-261229-VOO-B' }, {}).code, 'notrule');
  const ctx = { acct: 7, mkt: { ok: true }, n: 0, bpKRW: 1e6, sellable: 10, px: 10000 };
  const g = o => tossGuardKR({ cid, sym: '091160', side: 'BUY', qty: 10, ...o }, ctx);
  assert.equal(g({}).ok, true); assert.equal(tossGuardKR({ cid, sym: '091160', side: 'BUY', qty: 10 }, { ...ctx, n: 20 }).code, 'count');
  assert.equal(g({ qty: 51 }).code, 'big'); assert.equal(g({ qty: 0 }).code, 'amount'); assert.equal(g({ qty: 2.5 }).code, 'amount');
  assert.equal(tossGuardKR({ cid, sym: '091160', side: 'SELL', qty: 11 }, ctx).code, 'sellable');
  assert.equal(tossGuardKR({ cid, sym: '091160', side: 'SELL', qty: 60 }, { ...ctx, sellable: 100 }).ok, true, '매도는 50만원 넘어도 (보유 못 판 채 안 둠)');
  // 하루 20건 다 차면 그림자도 skipped_day_cap
  const H = mk(); await H.step('08:50');
  const s = H.io.m.get(K.KR_KEY); s.bk.shadow.n = { d: D, n: 20 }; H.io.m.set(K.KR_KEY, s);
  await H.step('09:00');
  assert.ok(H.st().journal.some(j => j.ev === 'skip' && j.tag === 'skipped_day_cap' && j.t === '229200'));
  assert.equal(H.st().bk.shadow.sl['229200'].qty, 0);
});

test('🇰🇷 원화/달러 분리 · 주문 번호 따로: 국내 ptk- · 미국 pt- · 서로의 종목·번호 거절', () => {
  assert.match(K.krCid(D, '091160', 'BUY', 1), /^ptk-261229-091160-B01$/);
  assert.ok(K.krCid(D, '042700', 'SELL', 20).length <= 36);
  assert.equal(TOSS.cidRe.test('ptk-261229-091160-B01'), false); assert.equal(TOSS_KR.cidRe.test('pt-261229-VOO-B'), false);
  const usCtx = { acct: 7, mkt: { ok: true }, plan: { sym: '091160', side: 'BUY', usd: 100 }, n: 0, bpUSD: 1e6, total: 1e6, px: 100 };
  assert.equal(tossGuard({ cid: 'pt-261229-091160-B', sym: '091160', side: 'BUY', usd: 100 }, usCtx).code, 'symbol', '미국 길은 국내 종목 거절');
  const krCtx = { acct: 7, mkt: { ok: true }, n: 0, bpKRW: 1e9, sellable: 1e6, px: 100 };
  assert.equal(tossGuardKR({ cid: 'ptk-261229-VOO-B01', sym: 'VOO', side: 'BUY', qty: 1 }, krCtx).code, 'symbol', '국내 길은 미국 종목 거절');
  assert.equal(tossGuardKR({ cid: 'ptk-261229-091160-B01', sym: '091160', side: 'BUY', qty: 1, usd: 5 }, krCtx).code, 'amount', '달러 금액 주문 거절');
  assert.ok(!K.KR_SYMS.some(s => TOSS.syms.includes(s)) && TOSS.syms.every(s => !TOSS_KR.syms.includes(s)));
  // 출금·이체·환전 없음 · 원화 숫자만
  const src = read('app/js/stockkr.js');
  assert.doesNotMatch(src, /withdraw|transfer|exchange|orderAmount|\busd\b|USD/i);
});

test('🇰🇷 카드·폰 상태·아이 요약: 국내 4칸 묶음 · sl 슬라이스 kr (숫자만) · 18:00 요약에 국내 줄', async () => {
  const io = memIO(), F = fakeKr({ px: { '042700': 200000 } }); F.bars['042700'] = flat(200000, 30, 8000);
  let T = at('08:50'); const tgs = [];
  const R = M.makeStockMock({ io, cfg: () => ({ krTeam: 'shadow', stockSumAt: '18:00' }), writer: () => true, tossRun: F.fn, tg: (x, k) => { tgs.push([k, x]); return true; }, now: () => T, setI: () => 0, base: () => '' });
  for (const hm of ['08:50', '09:00', '10:00']) { T = at(hm); if (hm === '10:00') F.px['042700'] = 205000; await R.kick(); }
  const cd = R.card(T); const sec = cd.secs.find(x => /^🇰🇷 국내 4칸/.test(x.h));
  assert.ok(sec, '카드 묶음'); assert.match(sec.h, /🟢 그림자/); assert.ok(sec.lines.some(l => /^229200 KODEX 코스닥150 25% · B 20MA \+10\/−5%/.test(l)));
  assert.ok(sec.lines.some(l => /⏭ .*042700/.test(l)), '건너뜀 까닭');
  const v = R.liveView(T); assert.ok(v.kr && v.kr.sl.length === 4);
  const sl = CTL.slIn({ on: false, kr: { ...v.kr, token: 'SECRET', sl: [...v.kr.sl, { t: 'VOO', cash: 1 }] } });
  assert.ok(sl.kr && sl.kr.sl.length === 4 && !JSON.stringify(sl).includes('SECRET'));
  const srv = R.card(T, { srv: { ...sl, isLive: false, base: '', nextAt: 0 } }); assert.ok(srv.secs.some(x => /^🇰🇷 국내 4칸/.test(x.h)), '폰 카드도 서버 국내 상태');
  T = at('18:01'); await R.kick();
  const sum = tgs.find(([k]) => /^stksum:/.test(k)); assert.ok(sum, '아이 요약'); assert.match(sum[1], /🇰🇷 국내 4칸 \(🟢 그림자\): 합계 .* 건너뜀 1/);
});

test('🇰🇷 고정 파일 안 건드림 · 서버 사본 · 버전', () => {
  assert.match(read('app/js/stockmock.js'), /makeStockKr/);
  assert.match(read('server/runner.mjs'), /'krOrder'\]\)/); assert.match(read('server/runner.mjs'), /krCopyPick\(await bridge\.read\('stockKr'\)/);
  assert.match(read('app/js/backup.js'), /'stockKr'/);
  assert.match(read('app/index.html'), /<select name="krTeam">/);
});

test('🇰🇷 버그 막기: 안 된 실전 매도는 5분 뒤 다시 (보유를 놓지 않음) · 다음 날도 9:05 뒤 처음이면 오늘 시가를 토스 일봉에서', async () => {
  const H = mk({ cfg: { krTeam: 'live' } });
  await H.step('08:50'); await H.step('09:01'); H.F.px['091160'] = 10150; await H.step('10:00'); await H.step('10:01');
  const q = H.st().bk.live.sl['091160'].qty; assert.ok(q > 0);
  const f0 = H.F.fn; let rej = 1;
  H.F.fn = async (op, a) => (op === 'krOrder' && a.side === 'SELL' && rej-- > 0 ? { ok: false, code: 'internal', why: '토스 500' } : f0(op, a));
  const R2 = K.makeStockKr({ io: H.io, cfg: () => ({ krTeam: 'live' }), writer: () => true, tossRun: (...a) => H.F.fn(...a), tg: (x, k) => { H.tgs.push([k, x]); return true; }, now: () => H.T.t });
  const st2 = async hm => { H.T.t = at(hm); return R2.step(); };
  await st2('15:20');
  assert.equal(H.st().bk.live.sl['091160'].qty, q); assert.equal(H.st().bk.live.sl['091160'].again, 'close_1520');
  assert.ok(H.st().journal.some(j => j.ev === 'reject' && j.t === '091160' && j.side === 'SELL'));
  await st2('15:22'); assert.equal(H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'SELL').length, 0, '5분 안엔 다시 안 냄');
  await st2('15:26'); await st2('15:27');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0, '다시 내서 팖'); assert.equal(H.st().bk.live.sl['091160'].again, '');
  // 다음 날 09:30 처음 → 토스 오늘 일봉 시가 사용 (어제 opensDone 이 남지 않음)
  const day2 = '2026-12-30';
  for (const k of Object.keys(H.F.bars)) H.F.bars[k] = [...H.F.bars[k].map(x => ({ ...x, d: back(day2, 31 - H.F.bars[k].indexOf(x)) })), { d: day2, o: k === '091160' ? 9900 : H.F.bars[k].at(-1).c, h: 1e9, l: 1, c: 1 }];
  H.T.t = at('08:50', day2); await R2.step();
  H.T.t = at('09:30', day2); await R2.step();
  assert.equal(H.st().bk.live.dd.sl['091160'].target, 9900 + 200 * 0.6, '시가 9900 (첫 값 아님)');
});
