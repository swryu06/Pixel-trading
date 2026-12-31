// 🇰🇷 v228.183 국내 3칸 (stockkr.js) — 돌파 진입·15:20 청산 · 스윙 시가 신호 · skipped_insufficient_cash · 월 리밸런싱 한 번 ·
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
function fakeKr({ srv = true, krw = 1e6, closed = false, bars = BARS(), px = {}, snapOk = true, mkt = null } = {}) {
  const F = { srv, krw, closed, bars, px: { '091160': 10000, '229200': 110, '069500': 100, '042700': 100000, ...px }, calls: [], orders: new Map(), snapOk, mkt, hold: {} };
  F.fn = async (op, a) => {
    F.calls.push([op, a]);
    if (op === 'krSnap') return F.snapOk ? { ok: true, krw: F.krw, srv: F.srv, hold: Object.entries(F.hold).filter(([, q]) => q > 0).map(([sym, qty]) => ({ sym, qty })), mkt: F.closed ? { ok: false, open: false, closed: true, why: '오늘 국내 휴장' } : F.mkt || { ok: true, open: true, closed: false, why: '' }, n: 0 } : { ok: false, why: '토스 키 없음 (sudo pt-keys)' };
    if (op === 'krCandles') return { ok: true, sym: a.sym, bars: F.bars[a.sym] || [] };
    if (op === 'krPrices') return { ok: true, px: { ...F.px } };
    if (op === 'krOrder') { if (!F.orders.has(a.cid)) { F.orders.set(a.cid, { ...a, id: 'o' + (F.orders.size + 1), fillPx: F.px[a.sym] }); F.hold[a.sym] = (F.hold[a.sym] || 0) + (a.side === 'BUY' ? a.qty : -a.qty); } return { ok: true, orderId: F.orders.get(a.cid).id }; }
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

test('🇰🇷 규칙 값: 50:30:20 · 시드 50만 · A K0.6 · B +10/−5 · +7/−3.5 · 한미반도체 없음 · krbot 설정과 같음', () => {
  const j = JSON.parse(read('krbot/config/settings_kr.json'));
  assert.equal(K.KR.seed, j.seed_krw);
  assert.deepEqual(j.sleeves.map(s => [s.ticker, s.weight]), [['091160', 0.5], ['229200', 0.3], ['069500', 0.2]]); assert.deepEqual(K.KR.sleeves.map(s => s.t), j.sleeves.map(s => s.ticker));
  for (const s of j.sleeves) {
    const x = K.KR.sleeves.find(y => y.t === s.ticker); assert.ok(x, s.ticker);
    assert.equal(x.w, s.weight); assert.equal(x.tax, s.sell_tax_pct);
    if (s.strategy.type === 'breakout') { assert.equal(x.type, 'A'); assert.equal(x.k, s.strategy.k); assert.equal(x.maFilter, s.strategy.ma20_filter); }
    else { assert.equal(x.type, 'B'); assert.equal(x.tp, s.strategy.take_profit_pct); assert.equal(x.sl, s.strategy.stop_loss_pct); }
  }
  assert.equal(K.KR.feePct, j.costs.fee_side_pct); assert.equal(K.KR.slipPct, j.costs.slippage_side_pct);
  assert.equal(K.KR.maxN, j.limits.max_orders_per_day); assert.equal(K.KR.ordMaxKRW, j.limits.max_order_krw);
  assert.equal(K.KR.sleeves.reduce((a, s) => a + s.w, 0), 1);
  assert.equal(K.krQty(250000, 10150), Math.floor(250000 / (10150 * 1.0005 * 1.00015)));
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
  let x = H.st().bk.shadow.sl['091160']; const q = K.krQty(250000, 10150);
  assert.equal(x.qty, q); assert.ok(x.cash > 0 && x.cash < 250000);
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
  const b = K.krBook(); const prep = { '229200': pu, '069500': pd, '091160': K.krPrep(flat(10000)) };
  b.sl['069500'].qty = 100; b.sl['069500'].entry = 95; b.sl['069500'].cost = 9500;
  K.krMorning(b, prep, D);
  assert.equal(b.sl['229200'].pend, 'buy_open'); assert.equal(b.sl['069500'].pend, 'sell_open');
  assert.deepEqual(K.krTick(b, prep, { '229200': 110, '069500': 90 }, '08:59', D), [], '장 전엔 아무것도');
  const a = K.krTick(b, prep, { '229200': 110, '069500': 90 }, '09:00', D);
  assert.deepEqual(a.map(x => [x.t, x.side, x.why]), [['229200', 'BUY', 'ma20_cross_up'], ['069500', 'SELL', 'ma20_break']]);
  assert.deepEqual(K.krTick(b, prep, { '229200': 110, '069500': 94 }, '09:01', D).filter(x => x.t !== '091160'), [], '시가 신호는 한 번');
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
  const x = H.st().bk.shadow.sl['229200']; assert.equal(x.qty, K.krQty(150000, 110)); assert.equal(H.st().journal.find(j => j.t === '229200' && j.ev === 'entry').tag, 'ma20_cross_up');
  H.T.d = '2026-12-30'; H.F.bars['229200'] = mkBars([...Array(28).fill(110), 111, 90], '2026-12-30', 4); H.F.px['229200'] = 91;
  assert.equal(await H.step('08:49'), 'wait', '날짜 바뀜은 두 번 봐야 믿음'); await H.step('08:50'); assert.equal(H.st().bk.shadow.sl['229200'].pend, 'sell_open');
  await H.step('09:00'); assert.equal(H.st().bk.shadow.sl['229200'].qty, 0);
  assert.equal(H.st().journal.filter(j => j.t === '229200' && j.ev === 'exit')[0].tag, 'ma20_break');
});

test('🇰🇷 1주도 못 사면 에러 아님 → skipped_insufficient_cash (칸 현금 · 1주 필요액) · 칸마다 하루 한 번', async () => {
  const H = mk({ F: fakeKr({ px: { '091160': 300000 } }) });
  H.F.bars['091160'] = flat(300000, 30, 8000);
  await H.step('08:50'); await H.step('09:00'); // 목표 = 300000 + 8000*0.6 = 304800
  H.F.px['091160'] = 306000; assert.equal(await H.step('10:00'), 'shadow', '멈추지 않음');
  await H.step('10:01'); await H.step('11:00');
  const sk = H.st().journal.filter(j => j.ev === 'skip' && j.t === '091160');
  assert.equal(sk.length, 1, '하루 한 번');
  assert.equal(sk[0].tag, K.KR_SKIP); assert.equal(sk[0].cash, 250000); assert.equal(sk[0].need, Math.round(K.krNeed1(306000))); assert.equal(sk[0].mode, 'shadow');
  assert.equal(H.st().bk.shadow.sl['091160'].qty, 0);
  const v = K.krView(H.st(), { mode: 'shadow', t: at('11:00') }); assert.equal(v.skips[0].tag, K.KR_SKIP);
  assert.ok(K.krCardSec(v).lines.some(l => /⏭ 12-29 091160 현금 < 1주 \(현금 250,000원 < 1주 306,/.test(l)));
  assert.ok(!H.tgs.some(([k]) => /krblock|krrej/.test(k)), '에러 알림 아님');
});

test('🇰🇷 월 리밸런싱: 매달 첫 거래일 장 전 한 번 · 보유 칸 현금은 그대로', async () => {
  const b = K.krBook(); b.sl['091160'].cash = 300000; b.sl['229200'].cash = 50000; b.sl['229200'].qty = 100; b.sl['069500'].cash = 50000;
  const det = K.krRebalance(b, '2027-01');
  assert.ok(det && !det['229200'], '보유 칸 빠짐');
  const pool = 350000, ws = 0.5 + 0.2;
  assert.ok(Math.abs(b.sl['091160'].cash - pool * 0.5 / ws) < 1e-6); assert.equal(b.sl['229200'].cash, 50000);
  assert.equal(K.krRebalance(b, '2027-01'), null, '같은 달 두 번 안 함');
  assert.ok(K.krRebalance(b, '2027-02'));
  // 하루 흐름: 첫 날만 rebalance 기록
  const H = mk(); H.T.d = '2027-01-04'; H.F.bars = Object.fromEntries(Object.entries(BARS()).map(([k, v]) => [k, v.map(x => ({ ...x, d: back('2027-01-04', 31 - v.indexOf(x)) }))]));
  await H.step('08:50'); assert.equal(H.st().journal.filter(j => j.ev === 'rebalance').length, 1);
  H.T.d = '2027-01-05'; await H.step('08:49'); await H.step('08:50'); assert.equal(H.st().day.d, '2027-01-05'); assert.equal(H.st().journal.filter(j => j.ev === 'rebalance').length, 1, '다음 날 안 함');
});

test('🇰🇷 🔴 실전: 🧠 아이 검사 → 토스 주문 (ptk- 번호 · 정수 주 · 원화) → 체결 확인 → 장부 · 15:20 매도', async () => {
  const H = mk({ cfg: { krTeam: 'live' } });
  assert.equal(await H.step('08:50'), 'live');
  assert.ok(H.st().bk.live, '실전 장부 시작'); assert.ok(H.tgs.some(([k]) => k === `krstart:${D}`));
  await H.step('09:01'); H.F.px['091160'] = 10150; await H.step('10:00');
  const o = [...H.F.orders.values()].find(x => x.sym === '091160');
  assert.equal(o.cid, 'ptk-261229-091160-B02', '229200 시가 매수가 B01'); assert.equal(o.side, 'BUY'); assert.ok(Number.isInteger(o.qty) && o.qty === K.krQty(250000, 10150)); assert.equal(o.usd, undefined);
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
  assert.equal(await H.step('08:50'), 'shadow', '키 없음 → 그림자로 (일봉·값이 되는 만큼)'); assert.match(H.st().day.why, /토스 조회 실패/);
  const F0 = fakeKr({ snapOk: false }), f0 = F0.fn; F0.fn = async (op, a) => (op === 'krCandles' ? { ok: false, why: '없는 일' } : f0(op, a));
  const H0 = mk({ cfg: { krTeam: 'live' }, F: F0 });
  assert.equal(await H0.step('08:50'), 'nosnap', '일봉도 없으면 쉼'); assert.equal(H0.st().journal.filter(j => j.ev === 'fallback').length, 1, '까닭 기록 하루 한 번');
  H0.R.state(); await H0.step('09:30'); assert.equal(H0.st().journal.filter(j => j.ev === 'fallback').length, 1);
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
  assert.equal(K.krAiCheck(ok, { n: 0, cash: 250000 }).ok, true);
  assert.equal(K.krAiCheck(ok, { n: 20, cash: 250000 }).code, 'count');
  assert.equal(K.krAiCheck({ ...ok, qty: 51 }, { n: 0, cash: 1e7 }).code, 'big');
  assert.equal(K.krAiCheck({ ...ok, qty: 25 }, { n: 0, cash: 250000 }).code, 'cash');
  assert.equal(K.krAiCheck({ ...ok, qty: 1.5 }, { n: 0, cash: 250000 }).code, 'amount');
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

test('🇰🇷 카드·폰 상태·아이 요약: 국내 3칸 묶음 · sl 슬라이스 kr (숫자만) · 18:00 요약에 국내 줄', async () => {
  const io = memIO(), F = fakeKr({ px: { '091160': 300000 } }); F.bars['091160'] = flat(300000, 30, 8000);
  let T = at('08:50'); const tgs = [];
  const R = M.makeStockMock({ io, cfg: () => ({ krTeam: 'shadow', stockSumAt: '18:00' }), writer: () => true, tossRun: F.fn, tg: (x, k) => { tgs.push([k, x]); return true; }, now: () => T, setI: () => 0, base: () => '' });
  for (const hm of ['08:50', '09:00', '10:00']) { T = at(hm); if (hm === '10:00') F.px['091160'] = 306000; await R.kick(); }
  const cd = R.card(T); const sec = cd.secs.find(x => /^🇰🇷 국내 3칸/.test(x.h));
  assert.ok(sec, '카드 묶음'); assert.match(sec.h, /🟢 그림자/); assert.ok(sec.lines.some(l => /^229200 KODEX 코스닥150 30% · B 20MA \+10\/−5%/.test(l)));
  assert.ok(sec.lines.some(l => /⏭ .*091160/.test(l)), '건너뜀 까닭');
  const v = R.liveView(T); assert.ok(v.kr && v.kr.sl.length === 3);
  const sl = CTL.slIn({ on: false, kr: { ...v.kr, token: 'SECRET', sl: [...v.kr.sl, { t: 'VOO', cash: 1 }] } });
  assert.ok(sl.kr && sl.kr.sl.length === 3 && !JSON.stringify(sl).includes('SECRET'));
  const srv = R.card(T, { srv: { ...sl, isLive: false, base: '', nextAt: 0 } }); assert.ok(srv.secs.some(x => /^🇰🇷 국내 3칸/.test(x.h)), '폰 카드도 서버 국내 상태');
  for (const c of [cd, srv]) { const i = c.secs.findIndex(x => /^📡 지훈 매도 계획/.test(x.h)); assert.ok(i > 0 && /^🇰🇷 국내 3칸/.test(c.secs[i - 1].h), '📡 지훈 매도 계획은 국내 3칸 바로 아래'); assert.ok(c.secs[i].lines.some(l => l.includes('15:20 전량 매도'))); }
  T = at('18:01'); await R.kick();
  const sum = tgs.find(([k]) => /^stksum:/.test(k)); assert.ok(sum, '아이 요약'); assert.match(sum[1], /🇰🇷 국내 3칸 \(🟢 그림자\): 합계 .* 건너뜀 1/);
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
  await st2('15:21'); assert.equal(H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'SELL').length, 0, '바로는 다시 안 냄 (15:20 뒤엔 2분 · 그 전엔 5분)');
  await st2('15:22'); await st2('15:23');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0, '다시 내서 팖'); assert.equal(H.st().bk.live.sl['091160'].again, '');
  // 다음 날 09:30 처음 → 토스 오늘 일봉 시가 사용 (어제 opensDone 이 남지 않음)
  const day2 = '2026-12-30';
  for (const k of Object.keys(H.F.bars)) H.F.bars[k] = [...H.F.bars[k].map(x => ({ ...x, d: back(day2, 31 - H.F.bars[k].indexOf(x)) })), { d: day2, o: k === '091160' ? 9900 : H.F.bars[k].at(-1).c, h: 1e9, l: 1, c: 1 }];
  H.T.t = at('08:49', day2); await R2.step(); H.T.t = at('08:50', day2); await R2.step();
  H.T.t = at('09:30', day2); await R2.step();
  assert.equal(H.st().bk.live.dd.sl['091160'].target, 9900 + 200 * 0.6, '시가 9900 (첫 값 아님)');
});

// ═══ v228.183 버그 검사 8건 (고친 뒤 모습) ═══
test('🇰🇷 버그1 늦게 여는 날 (새해 첫 거래일 10:00): 장 달력 시작 시각 전엔 시가 신호를 안 냄 · 10:00 에 B 시가 매수 · 그림자도 10:00 값 · 장 전 거절은 신호를 버리지 않음', async () => {
  const D2 = '2027-01-04', open10 = Date.UTC(2027, 0, 4, 1, 0);
  const bars = BARS(); for (const k of Object.keys(bars)) bars[k] = bars[k].map((b, i, a) => ({ ...b, d: back(D2, a.length - i) }));
  const F = fakeKr({ bars, mkt: { ok: false, open: true, closed: false, why: '국내 정규장 전', start: open10, end: Date.UTC(2027, 0, 4, 6, 30) } });
  const H = mk({ cfg: { krTeam: 'live' }, F }); H.T.d = D2;
  await H.step('08:50'); await H.step('09:00'); await H.step('09:01'); await H.step('09:59');
  assert.ok(!F.calls.some(([op]) => op === 'krOrder'), '10:00 전엔 주문 없음');
  assert.equal(H.st().bk.live.sl['229200'].pend, 'buy_open'); assert.equal(H.st().bk.shadow.sl['229200'].qty, 0);
  F.px['229200'] = 111; F.px['091160'] = 10050;
  await H.step('10:00'); await H.step('10:01');
  const st = H.st();
  assert.equal(st.journal.filter(j => j.mode === 'live' && j.t === '229200' && j.ev === 'entry').length, 1, '10:00 에 실전 시가 매수');
  const se = st.journal.find(j => j.mode === 'shadow' && j.t === '229200' && j.ev === 'entry'); assert.ok(se.at >= open10 && se.px > 111);
  assert.equal(st.bk.live.dd.sl['091160'].target, 10050 + 200 * 0.6, 'A 시가도 10:00 값');
  // 서버가 '장 전' 으로 거절해도 (시계 차이) 신호를 버리지 않고 5분 뒤 다시
  const F2 = fakeKr(); const f2 = F2.fn; let rej = 1; F2.fn = async (op, a) => { if (op === 'krOrder' && rej-- > 0) { F2.calls.push([op, a]); return { ok: false, code: 'market', why: '국내 정규장 전', hard: false }; } return f2(op, a); };
  const H2 = mk({ cfg: { krTeam: 'live' }, F: F2 });
  await H2.step('08:50'); await H2.step('09:00');
  assert.equal(H2.st().bk.live.sl['229200'].pend, 'buy_open', '거절 → 대기로 되돌림');
  await H2.step('09:02'); assert.equal(F2.calls.filter(([op]) => op === 'krOrder').length, 1, '5분 안엔 다시 안 냄');
  await H2.step('09:05'); await H2.step('09:06');
  assert.ok(H2.st().bk.live.sl['229200'].qty > 0, '5분 뒤 다시 내서 삼');
});

test('🇰🇷 버그2 키 없음·예전 서버·조회 실패: 그림자로 대신 돎 (까닭 기록 · 모의 체결) · 주말이면 쉼', async () => {
  const H = mk({ cfg: { krTeam: 'live' }, F: fakeKr({ snapOk: false }) });
  for (const hm of ['08:50', '09:00', '09:01', '09:30', '10:00', '12:00', '15:20', '15:31']) { H.F.px['091160'] = hm >= '09:30' ? 11000 : 10000; await H.step(hm); }
  const st = H.st();
  assert.equal(st.journal.filter(j => j.ev === 'fallback').length, 1); assert.match(st.journal.find(j => j.ev === 'fallback').why, /토스 조회 실패/);
  assert.ok(st.journal.some(j => j.mode === 'shadow' && j.t === '091160' && j.ev === 'entry') && st.journal.some(j => j.mode === 'shadow' && j.t === '091160' && j.ev === 'exit' && j.tag === 'close_1520'));
  assert.equal(st.bk.live, null); assert.ok(!H.F.calls.some(([op]) => op === 'krOrder'));
  const W = mk({ cfg: { krTeam: 'live' }, F: fakeKr({ snapOk: false }) }); W.T.d = '2027-01-02';
  assert.equal(await W.step('09:00'), 'holiday', '토요일 · 조회 실패 → 쉼');
});

test('🇰🇷 버그3 15:20 관문 다시 볼 때 토스 조회 한 번 실패: 아까 조회로 계속 → 15:20 매도 나감 · 실전 유지 · 1분 뒤 다시 조회', async () => {
  const H = mk({ cfg: { krTeam: 'live' } });
  await H.step('08:50'); await H.step('09:00');
  H.F.px['091160'] = 10150; await H.step('09:11'); await H.step('09:12');
  assert.ok(H.st().bk.live.sl['091160'].qty > 0);
  await H.step('15:09');
  H.F.snapOk = false; await H.step('15:20'); H.F.snapOk = true;
  const sells = H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'SELL'); assert.equal(sells.length, 1, '15:20 매도');
  assert.equal(H.st().day.live, true, '한 번 실패로 그림자로 안 바뀜');
  const n0 = H.F.calls.filter(([op]) => op === 'krSnap').length; await H.step('15:21');
  assert.equal(H.F.calls.filter(([op]) => op === 'krSnap').length, n0 + 1, '1분 뒤 다시 조회');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0);
  assert.ok(!H.st().journal.some(j => j.ev === 'fallback'));
  // 장 달력만 한 번 못 읽음 (mkt 모름) → 아까 값으로
  const H2 = mk({ cfg: { krTeam: 'live' } }); await H2.step('08:50');
  H2.F.mkt = { ok: false, open: false, closed: false, why: '국내 장 상태 모름' }; await H2.step('09:01');
  assert.equal(H2.st().day.live, true);
});

test('🇰🇷 버그4 실전 매수 바로 뒤 관문: 체결 기다리는 매수 금액은 빼고 봄 → 거짓 원화 부족 없음', async () => {
  const F = fakeKr({ krw: 500000 }); const inner = F.fn;
  F.fn = async (op, a) => { const r = await inner(op, a); if (op === 'krOrder' && a.side === 'BUY' && r.ok) F.krw -= a.qty * F.px[a.sym] + 5; return r; };
  const H = mk({ cfg: { krTeam: 'live' }, F });
  await H.step('08:50'); await H.step('09:00');
  H.F.px['091160'] = 10150; await H.step('09:01');
  const st = H.st();
  assert.equal(st.day.live, true); assert.ok(!st.journal.some(j => j.ev === 'fallback'));
  assert.ok(H.F.calls.some(([op, a]) => op === 'krOrder' && a.sym === '091160'), '실전 돌파 주문');
  assert.equal(K.krNeedLive({ sl: { ...Object.fromEntries(K.KR_SYMS.map(t => [t, { cash: 0 }])), '091160': { cash: 250000, busy: { side: 'BUY', qty: 10, px: 10000 } } } }), 250000 - K.krQty(1e9, 1) * 0 - 10 * K.krNeed1(10000));
});

test('🇰🇷 버그5 실전 막힌 아침 (원화 부족): B 시가 매수 신호는 대기 + 기록 · 원화가 돌아오면 그날 삼', async () => {
  const F = fakeKr({ krw: 1e6 }); const H = mk({ cfg: { krTeam: 'live' }, F });
  H.T.d = '2026-12-28';
  const bars28 = {}; for (const k of Object.keys(BARS())) bars28[k] = flat(k === '229200' ? 100 : +BARS()[k].at(-1).c, 30, 4).map((b, i, a) => ({ ...b, d: back('2026-12-28', a.length - i) }));
  F.bars = bars28; await H.step('08:50'); await H.step('15:31');
  H.T.d = D; F.bars = BARS(); F.krw = 100000;
  await H.step('08:50'); await H.step('09:00');
  assert.equal(H.st().bk.live.sl['229200'].pend, 'buy_open');
  const sk = H.st().journal.filter(j => j.mode === 'live' && j.t === '229200' && j.tag === 'skipped_exit_only'); assert.equal(sk.length, 1); assert.match(sk[0].why, /원화 부족/);
  await H.step('09:01'); assert.equal(H.st().journal.filter(j => j.tag === 'skipped_exit_only').length, 1, '하루 한 번');
  F.krw = 1e6;
  for (const hm of ['09:30', '09:41', '10:00']) await H.step(hm);
  assert.equal(H.st().day.live, true); assert.ok(H.st().bk.live.sl['229200'].qty > 0, '그날 실전으로 삼');
  // 15:20 넘도록 막혀 있으면 그날 신호는 버림 (다음 날은 아침 일봉으로 다시)
  const b = K.krBook(); const pu = K.krPrep(crossUp()); const prep = { '229200': pu }; K.krMorning(b, prep, D);
  assert.deepEqual(K.krTick(b, prep, { '229200': 110 }, '09:00', D, { exitOnly: true }), []); assert.equal(b.sl['229200'].pend, 'buy_open');
  K.krTick(b, prep, { '229200': 110 }, '15:21', D, { exitOnly: true }); assert.equal(b.sl['229200'].pend, null);
});

test('🇰🇷 버그6 토스가 거절한 매도를 5분 뒤 다시 낼 때 다른 주문 번호 (토스 10분 멱등에 안 걸림)', async () => {
  const F = fakeKr(); const inner = F.fn; let rejectSells = true;
  F.fn = async (op, a) => { if (op === 'krOrder' && a.side === 'SELL' && rejectSells) { F.calls.push([op, a]); return { ok: false, code: 'rejected', why: '토스 422', rejected: true }; } return inner(op, a); };
  const H = mk({ cfg: { krTeam: 'live' }, F });
  await H.step('08:50'); await H.step('09:00');
  H.F.px['091160'] = 10150; await H.step('09:05'); await H.step('09:06');
  await H.step('15:20'); await H.step('15:21'); await H.step('15:22');
  const cids = F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'SELL' && a.sym === '091160').map(([, a]) => a.cid);
  assert.equal(cids.length, 2); assert.notEqual(cids[0], cids[1]);
  for (const c of cids) assert.ok(TOSS_KR.cidRe.test(c) && c.length <= 36);
  await H.step('15:31'); assert.equal(H.st().bk.live.sl['091160'].again, 'close_1520'); assert.ok(H.tgs.some(([k]) => k === `krleft:${D}:091160`), '못 판 것 🚨 · 다음 날 시가 정리');
  // 토스에 안 들어간 주문 (not_placed) 은 앱 하루 건수에서도 뺌
  const b = K.krBook(); b.n = { d: D, n: 3 }; b.dd = { d: D, sl: {} }; b.sl['069500'].busy = { cid: 'ptk-261229-069500-B03', side: 'BUY', qty: 1, px: 100, at: at('09:00') };
  const io = memIO(); const st0 = K.krInit(at('08:50')); st0.bk.live = b; st0.day.d = D; st0.day.closed = true; io.save(K.KR_KEY, st0);
  const R = K.makeStockKr({ io, cfg: () => ({ krTeam: 'live' }), writer: () => true, tossRun: async op => (op === 'krGet' ? { ok: false, none: true, why: '토스 주문 목록에 없음' } : { ok: false }), now: () => at('16:00') });
  await R.step(); assert.equal(io.m.get(K.KR_KEY).bk.live.n.n, 2);
});

test("🇰🇷 버그7 ⚙ 'off' 인데 실전 보유가 남음: 새 매수 없이 규칙대로 정리 매도 (15:20) · 알림 · 다 팔면 진짜 쉼", async () => {
  const cfg = { krTeam: 'live' }; const H = mk({ cfg });
  await H.step('08:50'); await H.step('09:00');
  H.F.px['091160'] = 10150; await H.step('09:05'); await H.step('09:06');
  assert.ok(H.st().bk.live.sl['091160'].qty > 0);
  cfg.krTeam = 'off';
  const nB = H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'BUY').length;
  for (const hm of ['14:00', '15:20', '15:21']) assert.equal(await H.step(hm), 'off');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0, '15:20 정리');
  assert.ok(H.tgs.some(([k]) => k === `kroff:${D}`));
  assert.equal(H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === 'BUY').length, nB, '새 매수 없음');
  assert.ok(H.st().bk.live.sl['229200'].qty > 0, 'B 스윙 보유는 규칙대로 (20MA 이탈·익절·손절 때) 정리');
  const s2 = H.io.m.get(K.KR_KEY); s2.bk.live.sl['229200'].qty = 0; H.io.m.set(K.KR_KEY, s2);
  const n0 = H.F.calls.length; assert.equal(await H.step('15:25'), 'off'); assert.equal(H.F.calls.length, n0, '실전 보유 없으면 조회도 안 함');
});

test('🇰🇷 버그8 실전 장부를 잃음: 토스에 3종목 보유가 있으면 시드로 새로 시작 안 함 (🚨 · 그림자로만) · 서버 사본이 빈 새 장부보다 먼저 · 보유가 장부보다 적으면 🚨', async () => {
  const { krCopyPick } = await import('../../server/toss.mjs');
  const H = mk({ cfg: { krTeam: 'live' } });
  await H.step('08:50'); await H.step('09:00');
  H.F.px['091160'] = 10150; await H.step('09:05'); await H.step('09:06');
  const q = H.st().bk.live.sl['091160'].qty; assert.ok(q > 0);
  const mirror = JSON.stringify(H.st());
  H.io.m.delete(K.KR_KEY);
  H.T.d = '2026-12-30'; H.F.bars = Object.fromEntries(Object.entries(BARS()).map(([k, a]) => [k, a.map((b, i) => ({ ...b, d: back('2026-12-30', a.length - i) }))]));
  H.F.hold = { '091160': q };
  await H.step('08:50'); await H.step('09:00'); await H.step('09:01');
  const st = H.st();
  assert.equal(st.bk.live, null, '시드로 새 실전 장부 안 만듦'); assert.equal(st.day.live, false); assert.match(st.day.why, /보유가 있는데 실전 장부가 없음/);
  assert.ok(H.tgs.some(([k, m]) => k === 'krorphan:2026-12-30' && /091160/.test(m) && /🚨/.test(m)));
  assert.ok(!H.F.calls.some(([op, a]) => op === 'krOrder' && a.cid.includes('301230')), '주문 없음');
  const fresh = JSON.stringify(K.krInit(at('08:50', '2026-12-30')));
  assert.equal(krCopyPick(fresh, mirror), mirror, '빈 새 장부보다 실전 보유가 있는 사본');
  assert.equal(krCopyPick(mirror, mirror), null, '앱에 실전 장부가 있으면 그대로');
  assert.equal(krCopyPick(fresh, fresh), null);
  // 토스 보유가 장부보다 적음 → 🚨
  const H2 = mk({ cfg: { krTeam: 'live' } });
  await H2.step('08:50'); await H2.step('09:00'); H2.F.px['091160'] = 10150; await H2.step('09:05'); await H2.step('09:06');
  H2.F.hold['091160'] = 1; await H2.step('09:20');
  assert.ok(H2.tgs.some(([k, m]) => k === `krshort:${D}` && /091160 장부 \d+주 · 토스 1주/.test(m)));
  const run = read('server/runner.mjs'); assert.match(run, /async function restoreLive\(\)[\s\S]*krCopyPick\(await bridge\.read\('stockKr'\)/, '페이지 열 때 국내 장부도 사본에서');
});

// ═══ v228.183 모의 운영(시뮬) 에서 찾은 10건 (고친 뒤 모습) ═══
const liveBuy = async (o = {}) => { // 🔴 실전 · 091160 돌파 매수 체결까지 (09:05 주문 → 09:06 장부)
  const H = mk({ cfg: { krTeam: 'live' }, ...o });
  await H.step('08:50'); await H.step('09:00'); H.F.px['091160'] = 10150; await H.step('09:05'); await H.step('09:06');
  return H;
};
const orders = (H, side, sym = '091160') => H.F.calls.filter(([op, a]) => op === 'krOrder' && a.side === side && a.sym === sym).map(([, a]) => a);

test('🇰🇷 시뮬1 매도 체결 뒤 옛 원화 조회: 매도 대금만큼은 관문에서 빼고 다음 확인에 원화를 새로 읽음 → 거짓 「원화 부족 → 그림자」 없음', async () => {
  const F = fakeKr({ krw: 500000 }); const inner = F.fn;
  F.fn = async (op, a) => { const r = await inner(op, a); if (op === 'krOrder' && a.side === 'BUY' && r.ok) F.krw -= a.qty * F.px[a.sym] + 5; return r; }; // 매도 대금은 가짜 토스 원화에 안 넣음 = 옛 조회
  const H = await liveBuy({ F });
  await H.step('15:15'); assert.equal(H.st().day.live, true);
  await H.step('15:20'); const snaps = () => H.F.calls.filter(([op]) => op === 'krSnap').length, n0 = snaps();
  await H.step('15:21');
  let st = H.st(); assert.equal(st.bk.live.sl['091160'].qty, 0, '매도 체결이 장부에');
  assert.equal(st.day.live, true, '실전 그대로'); assert.ok(!st.journal.some(j => j.ev === 'fallback')); assert.ok(!H.tgs.some(([, m]) => /원화 부족/.test(m)));
  assert.equal(snaps(), n0, '15:21 엔 아까 조회 그대로 (10분 안)');
  F.krw = 500000 - 600; await H.step('15:22'); assert.equal(snaps(), n0 + 1, '매도 체결 다음 확인에 원화를 새로 읽음'); assert.equal(H.st().day.live, true);
  F.krw = 100000; await H.step('15:23'); await H.step('15:29'); await H.step('15:34');
  const H2 = await liveBuy({ F: fakeKr({ krw: 500000 }) }); H2.F.krw = 100000; await H2.step('09:20'); assert.equal(H2.st().day.live, false, '진짜 원화 부족은 그대로 그림자'); assert.match(H2.st().day.why, /원화 부족/);
});

test('🇰🇷 시뮬2 15:20 매도 주문 답을 못 받음 (확인 중): 다음 확인에 같은 번호로 다시 보냄 → 그날 팖 · 15:20 뒤 거절된 매도는 2분 뒤 다시 · 매수는 15:20 뒤 다시 안 보냄', async () => {
  const F = fakeKr(); const inner = F.fn; let lost = 1, lostBuy = 0;
  F.fn = async (op, a) => {
    if (op === 'krOrder' && a.side === 'SELL' && lost > 0) { lost--; F.calls.push([op, a]); F.unk = a.cid; return { ok: false, code: 'checking', checking: true, why: '토스 답이 없어 주문 결과 모름' }; }
    if (op === 'krOrder' && a.side === 'BUY' && lostBuy > 0) { lostBuy--; F.calls.push([op, a]); F.unk = a.cid; return { ok: false, code: 'checking', checking: true, why: '모름' }; }
    if (op === 'krGet' && a.cid === F.unk && !F.orders.has(a.cid)) { F.calls.push([op, a]); return { ok: false, code: 'checking', checking: true, why: '토스가 받았는지 확인 중' }; }
    return inner(op, a);
  };
  const H = await liveBuy({ F }); const q = H.st().bk.live.sl['091160'].qty;
  await H.step('15:20'); assert.equal(H.st().bk.live.sl['091160'].busy.side, 'SELL');
  await H.step('15:21');
  const ss = orders(H, 'SELL'); assert.equal(ss.length, 2); assert.equal(ss[0].cid, ss[1].cid, '같은 주문 번호 (토스 멱등 키 → 두 번 안 생김)'); assert.equal(ss[1].qty, q);
  const st = H.st(); assert.equal(st.bk.live.sl['091160'].qty, 0, '15:21 에 팖'); assert.equal(st.journal.filter(j => j.ev === 'exit' && j.t === '091160')[0].tag, 'close_1520');
  await H.step('15:31'); assert.ok(!H.tgs.some(([k]) => String(k).startsWith('krleft')));
  // 매수: 15:19 에 답 못 받음 → 15:20 뒤엔 다시 안 보냄 (청산 시각 뒤에 사지 않음)
  const F2 = fakeKr(); const in2 = F2.fn; let lb = 1;
  F2.fn = async (op, a) => { if (op === 'krOrder' && a.side === 'BUY' && a.sym === '091160') { F2.calls.push([op, a]); return { ok: false, code: 'checking', checking: true, why: '모름' }; } if (op === 'krGet' && a.cid.includes('091160')) return { ok: false, code: 'checking', checking: true, why: '확인 중' }; return in2(op, a); };
  const H2 = mk({ cfg: { krTeam: 'live' }, F: F2 });
  await H2.step('08:50'); await H2.step('09:00'); await H2.step('15:18'); H2.F.px['091160'] = 10150; await H2.step('15:19'); await H2.step('15:20'); await H2.step('15:21');
  assert.equal(orders(H2, 'BUY').length, 1, '15:20 뒤 매수 다시 안 보냄');
  const H3 = mk({ cfg: { krTeam: 'live' }, F: (() => { const F3 = fakeKr(); const in3 = F3.fn; let k = 0; F3.fn = async (op, a) => { if (op === 'krOrder' && a.side === 'BUY' && a.sym === '091160' && k++ < 1) { F3.calls.push([op, a]); return { ok: false, code: 'checking', checking: true, why: '모름' }; } if (op === 'krGet' && !F3.orders.has(a.cid)) return { ok: false, code: 'checking', checking: true, why: '확인 중' }; return in3(op, a); }; return F3; })() });
  await H3.step('08:50'); await H3.step('09:00'); H3.F.px['091160'] = 10150; await H3.step('10:00'); await H3.step('10:01');
  const bs = orders(H3, 'BUY'); assert.equal(bs.length, 2); assert.equal(bs[0].cid, bs[1].cid); assert.ok(H3.st().bk.live.sl['091160'].qty > 0, '장중 매수는 같은 번호로 다시 보내 체결');
  void lb; void lostBuy;
});

test('🇰🇷 시뮬3·9 마감 🚨: 15:20 매도가 종가 단일가로 15:30 뒤 체결되면 거짓 「매도가 안 됨」 없음 · 마감 뒤 늦게 체결된 매수는 그때 🚨 (내일 시가 정리)', async () => {
  const F = fakeKr(); const inner = F.fn; let pend = true;
  F.fn = async (op, a) => { if (op === 'krGet' && pend && F.orders.get(a.cid)?.side === 'SELL') { F.calls.push([op, a]); return { ok: true, status: 'PENDING', filledQty: 0, avgPx: 0 }; } return inner(op, a); };
  const H = await liveBuy({ F });
  await H.step('15:20'); await H.step('15:25'); assert.equal(await H.step('15:30'), 'live');
  assert.equal(H.st().day.closed, true); assert.ok(H.st().bk.live.sl['091160'].busy, '매도 주문 체결 기다림');
  assert.ok(!H.tgs.some(([k]) => String(k).startsWith('krleft')), '주문이 아직 안 끝남 → 🚨 안 냄');
  pend = false; assert.equal(await H.step('15:31'), 'closed');
  assert.equal(H.st().bk.live.sl['091160'].qty, 0); assert.ok(!H.tgs.some(([k]) => String(k).startsWith('krleft')));
  // 매수가 마감 뒤에야 체결 → 그때 🚨
  const F2 = fakeKr(); const in2 = F2.fn; let p2 = true;
  F2.fn = async (op, a) => { if (op === 'krGet' && p2 && F2.orders.get(a.cid)?.sym === '091160') return { ok: true, status: 'PENDING', filledQty: 0, avgPx: 0 }; return in2(op, a); };
  const H2 = await liveBuy({ F: F2 });
  await H2.step('15:20'); await H2.step('15:30'); assert.ok(!H2.tgs.some(([k]) => String(k).startsWith('krleft')));
  p2 = false; await H2.step('15:35');
  assert.ok(H2.st().bk.live.sl['091160'].qty > 0); assert.ok(H2.tgs.some(([k, m]) => k === `krleft:${D}:091160` && /내일 시가에 정리/.test(m)), '늦은 체결 → 🚨');
  await H2.step('15:36'); assert.equal(H2.tgs.filter(([k]) => String(k).startsWith('krleft')).length, 1, '칸마다 하루 한 번');
});

test('🇰🇷 시뮬4 장부가 서버 사본으로 조금 되돌아감: 서버 주문 기록에 있는데 장부에 없는 오늘 주문을 되찾음 (두 번 안 삼 · 15:20 에 팖) · 토스 보유 > 장부 🚨', async () => {
  const F = fakeKr(); const inner = F.fn;
  F.fn = async (op, a) => { const r = await inner(op, a); if (op === 'krSnap' && r.ok) r.own = [...F.orders.values()].map(o => ({ cid: o.cid, sym: o.sym, side: o.side, at: at('09:05') })); if (op === 'krGet' && r.ok) r.qty = F.orders.get(a.cid).qty; return r; };
  const H = mk({ cfg: { krTeam: 'live' }, F });
  await H.step('08:50'); await H.step('09:00');
  const stale = structuredClone(H.st()); // 주문 앞의 사본
  H.F.px['091160'] = 10150; await H.step('09:05'); await H.step('09:06');
  const q = H.st().bk.live.sl['091160'].qty; assert.ok(q > 0);
  H.io.save(K.KR_KEY, stale); // 크롬 기록 잃음 → 주문 앞 사본으로 되살아남
  const R2 = K.makeStockKr({ io: H.io, cfg: () => ({ krTeam: 'live' }), writer: () => true, tossRun: (...a) => H.F.fn(...a), tg: (x, k) => { H.tgs.push([k, x]); return true; }, now: () => H.T.t });
  const s2 = async hm => { H.T.t = at(hm); return R2.step(); };
  H.F.px['091160'] = 10000; // 지금은 목표가 아래 (다시 살 신호 없음)
  await s2('09:08');
  let st = H.st(); assert.equal(st.bk.live.sl['091160'].qty, q, '되찾은 매수 체결이 장부에'); assert.equal(st.bk.live.dd.sl['091160'].done, true);
  assert.ok(st.journal.some(j => j.ev === 'order' && j.tag === 'recovered' && j.t === '091160')); assert.ok(H.tgs.some(([k]) => String(k).startsWith('kradopt:ptk-')));
  assert.equal(st.day.live, true); assert.equal(st.bk.live.n.n, 2, '하루 건수에도 (229200 시가 매수 + 되찾은 것)');
  H.F.px['091160'] = 10200; await s2('09:09'); await s2('09:20');
  assert.equal(orders(H, 'BUY').length, 1, '두 번 안 삼'); assert.equal(H.st().journal.filter(j => j.tag === 'recovered' && j.ev === 'order').length, 1, '한 번만 되찾음');
  await s2('15:20'); await s2('15:21'); assert.equal(H.st().bk.live.sl['091160'].qty, 0, '15:20 에 팖');
  const sc = orders(H, 'SELL')[0].cid; assert.notEqual(sc.slice(-2), orders(H, 'BUY')[0].cid.slice(-2), '되찾은 번호 뒤 순번');
  // 토스 보유가 장부보다 많음 → 🚨 하루 한 번 (팔지는 않음)
  const H2 = await liveBuy(); H2.F.hold['069500'] = 5; await H2.step('09:20'); await H2.step('09:40');
  assert.equal(H2.tgs.filter(([k, m]) => k === `krmore:${D}` && /069500 장부 0주 · 토스 5주/.test(m)).length, 1);
  assert.equal(orders(H2, 'SELL', '069500').length, 0);
});

test('🇰🇷 시뮬5 체결가가 수량을 셈한 값보다 높음: 모자란 칸 현금은 다른 칸에서 (음수로 안 남음 · 합계 그대로) · 관문은 음수를 0 으로 자르지 않음', () => {
  const b = K.krBook(); const sum0 = K.krCashSum(b);
  const res = K.krApplyFill(b, '229200', 'BUY', { qty: 12, px: 12736, comm: 19 }, D); // 칸 현금 150,000 < 152,851
  assert.ok(res.over > 2000); assert.equal(b.sl['229200'].cash, 0); assert.equal(b.sl['229200'].qty, 12);
  assert.ok(Math.abs(K.krCashSum(b) - (sum0 - res.cost)) < 1e-6, '합계 = 시드 − 쓴 돈'); for (const t of K.KR_SYMS) assert.ok(b.sl[t].cash >= 0, t);
  assert.ok(Math.abs(K.krNeedLive(b) - (sum0 - res.cost)) < 1e-6);
  const neg = { sl: Object.fromEntries(K.KR_SYMS.map(t => [t, { cash: t === '229200' ? -2383 : 100000 }])) };
  assert.equal(K.krNeedLive(neg), 200000 - 2383, '음수 칸은 그대로 더함 (필요액이 부풀지 않음)');
  assert.equal(K.krGate({ mode: 'live', path: true, snap: { ok: true, srv: true, krw: 197617, mkt: { open: true } }, need: K.krNeedLive(neg) }).live, true);
});

test('🇰🇷 시뮬7 하루 한도: 한 칸의 매도가 자꾸 취소돼도 다른 칸 주문 자리(칸마다 3건)는 남음 → 15:20 돌파 매도 나감 · 한도에 걸린 매도는 🚨', async () => {
  const H = await liveBuy();
  const st = H.st(), lv = st.bk.live; // 229200 스윙 보유의 매도가 14번 취소됐다고 침
  assert.ok(lv.sl['229200'].qty > 0);
  lv.n = { d: D, n: 15 }; lv.seq = { d: D, n: 15 }; lv.dd.sl['229200'].n = 14; lv.sl['229200'].again = 'stop_loss'; H.io.save(K.KR_KEY, st);
  await H.step('13:00');
  assert.equal(orders(H, 'SELL', '229200').length, 0, '남은 5건은 다른 두 칸 몫 (2 + 3)'); assert.ok(H.st().journal.some(j => j.tag === 'skipped_day_cap' && j.t === '229200' && j.mode === 'live'));
  assert.ok(H.tgs.some(([k, m]) => k === `krcap:${D}:229200` && /🚨/.test(m)));
  await H.step('15:20'); await H.step('15:21');
  assert.equal(orders(H, 'SELL', '091160').length, 1); assert.equal(H.st().bk.live.sl['091160'].qty, 0, '돌파 칸 15:20 매도는 나감');
  assert.equal(H.st().bk.live.dd.sl['091160'].n, 2); assert.equal(H.st().bk.live.n.n, 16);
  // 그림자 장부는 krbot 과 같이 하루 20건만 봄
  const S = mk(); await S.step('08:50'); const s0 = S.st(); s0.bk.shadow.n = { d: D, n: 19 }; S.io.save(K.KR_KEY, s0); await S.step('09:00');
  assert.ok(S.st().bk.shadow.sl['229200'].qty > 0, '그림자: 20번째 주문 됨');
});

test('🇰🇷 시뮬8 대표님이 직접 일부를 팖: 서버가 「팔 수 있는 수량보다 큼」 + 새 조회에서도 보유가 적음 → 장부 수량을 토스 보유에 맞추고 남은 것을 팖', async () => {
  const F = fakeKr(); const inner = F.fn;
  F.fn = async (op, a) => { if (op === 'krOrder' && a.side === 'SELL' && a.qty > (F.hold[a.sym] || 0)) { F.calls.push([op, a]); return { ok: false, code: 'sellable', why: '팔 수 있는 수량보다 큼', hard: true, sellable: F.hold[a.sym] || 0 }; } return inner(op, a); };
  const H = await liveBuy({ F }); const q = H.st().bk.live.sl['091160'].qty, cost = H.st().bk.live.sl['091160'].cost;
  H.F.hold['091160'] = q - 1; // 13:00 직접 1주 팖
  await H.step('13:00'); assert.equal(H.st().bk.live.sl['091160'].qty, q, '조회만으로는 장부를 안 고침 (🚨 만)'); assert.ok(H.tgs.some(([k]) => k === `krshort:${D}`));
  await H.step('15:20'); assert.equal(H.st().bk.live.sl['091160'].sc, q - 1);
  await H.step('15:21');
  let x = H.st().bk.live.sl['091160']; const adj = H.st().journal.find(j => j.ev === 'adjust' && j.tag === 'manual_sold');
  assert.equal(adj.qty, 1); assert.equal(adj.t, '091160'); assert.ok(H.tgs.some(([k]) => k === `kradj:${D}:091160`));
  assert.deepEqual(orders(H, 'SELL').map(a => a.qty), [q, q - 1], '남은 수량으로 다시'); assert.ok(Math.abs((x.cost ?? 0) - cost * (q - 1) / q) < 1e-6 || x.qty === 0);
  await H.step('15:22'); x = H.st().bk.live.sl['091160']; assert.equal(x.qty, 0); assert.equal(x.sc, undefined);
  await H.step('15:31'); assert.ok(!H.tgs.some(([k]) => String(k).startsWith('krleft')));
});

test('🇰🇷 시뮬10 서버 시계가 한 번 튐 (다음 날·전날로 한 번): 하루 표시를 지우지 않음 → 돌파 두 번 안 삼 · 진짜 다음 날은 두 번째 확인부터', async () => {
  const H = await liveBuy(); const d0 = H.st().day.d, j0 = H.st().journal.length;
  for (const dd of ['2026-12-30', '2026-12-28']) {
    H.T.d = dd; assert.equal(await H.step('12:00'), 'wait'); assert.equal(H.st().day.d, d0);
    H.T.d = D; assert.notEqual(await H.step('12:01'), 'wait');
  }
  H.T.d = '2026-12-30'; assert.equal(await H.step('12:02'), 'wait', '같은 틀린 날짜가 또 와도 다시 처음부터 셈'); H.T.d = D;
  H.F.px['091160'] = 10300; await H.step('12:03');
  const st = H.st(); assert.equal(st.day.d, D); assert.equal(st.bk.live.dd.sl['091160'].done, true);
  assert.equal(st.journal.filter(j => j.ev === 'entry' && j.t === '091160' && j.mode === 'live').length, 1, '돌파 하루 한 번'); assert.equal(orders(H, 'BUY').length, 1);
  assert.ok(st.journal.length >= j0);
});

// ═══ 📦 v228.192 한미반도체 뺌 (3칸 50:30:20) ═══
const old4 = ({ live = false, hm = null, held = null } = {}) => { // v228.191 까지의 4칸 장부 꼴
  const st = K.krInit(at('08:00')), bk = () => { const b = K.krBook(); Object.entries({ '091160': 175000, '229200': 125000, '069500': 75000 }).forEach(([t, c]) => { b.sl[t].cash = c; }); b.sl['042700'] = { ...structuredClone(b.sl['069500']), cash: 125000, ...(hm || {}) }; if (held) Object.assign(b.sl['229200'], held); b.reb = D.slice(0, 7); return b; };
  st.bk.shadow = bk(); if (live) st.bk.live = bk(); return st;
};
const inv = b => K.krValue(b, { '091160': 10000, '229200': 110, '069500': 100, '042700': 100000 });
test('📦 예전 4칸 장부 → 3칸: 한미반도체 현금을 주식 없는 칸끼리 50:30:20 · 주식 든 칸 그대로 · 합계 그대로 · 두 번 읽어도 같음', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);
  let o = K.krLoad(old4({ live: true }), at('08:50'));
  for (const b of [o.bk.live, o.bk.shadow]) { assert.deepEqual(Object.keys(b.sl).sort(), ['069500', '091160', '229200']); near(b.sl['091160'].cash, 250000); near(b.sl['229200'].cash, 150000); near(b.sl['069500'].cash, 100000); near(K.krCashSum(b), 500000); near(K.krNeedLive(b), 500000); }
  assert.deepEqual(o.journal.filter(j => j.tag === 'retired').map(j => [j.mode, j.t, j.cash]), [['live', '042700', 125000], ['shadow', '042700', 125000]]);
  const again = K.krLoad(structuredClone(o), at('08:51')); assert.deepEqual(again, o, '두 번째는 할 일 없음');
  o = K.krLoad(old4({ held: { cash: 500, qty: 1000, entry: 110, cost: 110000, entryD: '2026-12-28' } }), at('08:50')); const b = o.bk.shadow;
  assert.equal(b.sl['229200'].cash, 500); assert.equal(b.sl['229200'].qty, 1000); near(b.sl['091160'].cash, 375000 * 0.5 / 0.7); near(b.sl['069500'].cash, 375000 * 0.2 / 0.7);
  // 셋 다 보유 중이면 비중만큼 더해 둠 (돈이 사라지지 않음)
  const all = old4().bk.shadow; for (const t of K.KR_SYMS) Object.assign(all.sl[t], { qty: 1, entry: 100, cost: 100 }); const v = inv(all); K.krRetire(all); near(inv(all), v); assert.ok(!all.sl['042700']);
});
test('📦 한미반도체 주식이 남은 예전 장부 (실전): 새로 안 사고 규칙대로 팔기만 → 다 팔리면 3칸으로 · 어제 것은 시가에 · 오늘 것은 15:20', async () => {
  for (const [entryD, sellHm] of [['2026-12-28', '09:00'], [D, '15:20']]) {
    const H = mk({ cfg: { krTeam: 'live' } }); H.io.save(K.KR_KEY, old4({ live: true, hm: { cash: 25000, qty: 1, entry: 100000, cost: 100000, entryD } })); H.F.hold['042700'] = 1;
    await H.step('08:50'); assert.equal(H.st().bk.live.sl['042700'].qty, 1, '주식이 있으면 칸을 안 없앰');
    await H.step('09:00'); if (sellHm !== '09:00') { H.F.px['042700'] = 130000; await H.step('10:00'); assert.equal(H.st().bk.live.sl['042700'].qty, 1); await H.step(sellHm); }
    await H.step(sellHm.replace(/\d$/, '2')); await H.step(sellHm.replace(/\d$/, '3'));
    const os = [...H.F.orders.values()].filter(x => x.sym === '042700'); assert.deepEqual(os.map(x => [x.side, x.qty]), [['SELL', 1]], '매도 한 번 · 매수 없음');
    assert.equal(H.st().bk.live.sl['042700'], undefined, '다 팔고 칸 없앰'); assert.ok(H.st().journal.some(j => j.mode === 'live' && j.ev === 'exit' && j.t === '042700')); assert.ok(H.st().journal.some(j => j.mode === 'live' && j.tag === 'retired'));
    assert.ok(!H.tgs.some(([k]) => /krblock|krrej|krmore|krshort/.test(k)), H.tgs.map(x => x[0]).join());
  }
});
test('📦 한미반도체 매수는 앱·서버 두 곳에서 막힘 · 매도는 됨 · 새 실전 장부에 칸 없음 · 값·일봉도 안 물어봄 · 직접 산 한미반도체는 실전을 안 막음', async () => {
  const c = { cid: 'ptk-261229-042700-B01', qty: 1 }, S = { acct: 7, mkt: { ok: true }, n: 0, bpKRW: 1e9, sellable: 5, px: 100000 };
  assert.equal(K.krAiCheck({ ...c, t: '042700', side: 'BUY', px: 100000 }, { cash: 1e6 }).code, 'symbol'); assert.equal(K.krAiCheck({ ...c, t: '042700', side: 'SELL', px: 100000 }, { held: 1 }).ok, true);
  assert.equal(tossGuardKR({ ...c, sym: '042700', side: 'BUY' }, S).code, 'symbol'); assert.equal(tossGuardKR({ ...c, sym: '042700', side: 'SELL' }, S).ok, true); assert.equal(tossGuardKR({ ...c, sym: '042700', side: 'SELL', qty: 6 }, S).code, 'sellable');
  const H = mk({ cfg: { krTeam: 'live' } }); H.F.hold['042700'] = 3; // 대표님이 직접 산 것
  for (const hm of ['08:50', '09:00', '09:01', '10:00']) { H.F.px['042700'] = hm === '10:00' ? 150000 : 100000; await H.step(hm); }
  await H.step('15:20'); await H.step('15:21');
  assert.ok(H.st().bk.live); assert.deepEqual(Object.keys(H.st().bk.live.sl).sort(), ['069500', '091160', '229200']); assert.ok(!H.F.calls.some(([, a]) => JSON.stringify(a || {}).includes('042700')), '한미반도체는 묻지도 주문하지도 않음');
  assert.equal(H.F.hold['042700'], 3);
});
test('📦 비운 뒤 장부에 없던 오늘 한미반도체 매수 주문이 서버 기록에서 나옴 → 되찾아 15:20 에 팔고 돈 합계 맞음', async () => {
  const F = fakeKr(), inner = F.fn, cid = 'ptk-261229-042700-B07'; F.orders.set(cid, { cid, sym: '042700', side: 'BUY', qty: 1, id: 'z', fillPx: 100000 }); F.hold['042700'] = 1;
  F.fn = async (op, a) => { const r = await inner(op, a); if (op === 'krSnap' && r.ok) r.own = [{ cid, sym: '042700', side: 'BUY', at: at('09:10') }]; if (op === 'krGet' && r.ok) r.qty = r.filledQty; return r; };
  const H = mk({ cfg: { krTeam: 'live' }, F }); H.io.save(K.KR_KEY, old4({ live: true }));
  await H.step('08:50'); await H.step('09:12'); await H.step('09:13'); assert.equal(H.st().bk.live.sl['042700'].qty, 1, '되찾음');
  await H.step('15:20'); await H.step('15:21'); await H.step('15:22'); assert.equal(F.hold['042700'], 0); assert.equal(H.st().bk.live.sl['042700'], undefined);
  assert.ok(Object.values(H.st().bk.live.sl).every(x => x.cash >= 0));
});
