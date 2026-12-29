// 🔑 v228.174 토스 실전 준비 (기본 꺼짐) + 하루 체크 순서 (① 이탈 → ② 재진입·입금 → ③ 🔒 수익 확정) + 👥 태민·지훈·아이 + 🧠 아이 검사·요약
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const M = await import('../../app/js/stockmock.js');
const C = await import('../../app/js/stockcore.js');
const I = await import('../../app/js/stockinspect.js');
const LV = await import('../../app/js/stocklive.js');
const V = await import('../../app/js/stkvisit.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// 장부 하나 (값 = 수량 × 가격 · 가격은 모두 100)
function led({ cash = {}, val = {}, pend = {}, hold = { SPXL: true, TQQQ: true } } = {}) {
  const st = M.v1Blank(Date.parse('2026-12-29T16:00:00Z'), M.v1Cfg({}));
  for (const s of M.V1.syms) st.px[s] = { d: '2026-12-28', c: 100 };
  for (const [w, s] of M.V1.keys) { const k = `${w}.${s}`; st.w[w][s] = { cash: cash[k] || 0, qty: (val[k] || 0) / 100, avgCost: 80 }; }
  st.dec = Object.fromEntries(M.V1.syms.map(s => [s, { d: '2026-12-28', close: 100, sma: 90, distPct: 11.1, hold: hold[s] ?? true }]));
  st.pend = structuredClone(pend);
  return st;
}
const near = (a, b, e = 0.02) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

test('③ 🔒 대표님 경우: 레버리지 82% 인데 그날 SPXL 이탈 → SPXL 만 팔고 수익 확정 없음 (다른 칸 안 줄임)', () => {
  const st = led({ val: { 'vault.VOO': 18000, 'core.SPXL': 50000, 'core.TQQQ': 20000, 'swing.NVDL': 12000 }, pend: { 'core.SPXL': { act: 'sell', atD: '2026-12-29', sigD: '2026-12-28', why: 'core200' } } });
  near(M.v1Value(st).levPct, 82);
  const pr = M.v1Proj(st); near(pr.levPct, 32); // 이탈 뒤 = (20000 + 12000) / 100000
  assert.equal(M.lockPlan(st, '2026-12-28', '2026-12-29'), null, '이탈 뒤 32% → 확정 없음');
});

test('③ 🔒 같은 날 이탈 + 확정: 이탈 칸은 빼고 남은 레버리지만 값 비율로 줄임 · VOO 절대 안 팖', () => {
  const st = led({ val: { 'vault.VOO': 5000, 'core.SPXL': 10000, 'core.TQQQ': 60000, 'swing.NVDL': 25000 }, pend: { 'core.SPXL': { act: 'sell', atD: '2026-12-29', sigD: '2026-12-28', why: 'core200' } } });
  const L = M.lockPlan(st, '2026-12-28', '2026-12-29');
  near(L.levPct, 85); near(L.ex, 15000); assert.equal(L.net, 0);
  assert.deepEqual(L.ks.sort(), ['core.TQQQ', 'swing.NVDL']);
  near(L.frac, 15000 / 85000, 1e-6); near(L.parts['core.TQQQ'] + L.parts['swing.NVDL'], 15000);
  assert.ok(!L.ks.includes('vault.VOO') && !L.ks.includes('core.SPXL'));
});

test('③ 🔒 재진입 매수가 80% 를 넘기면 그 매수부터 줄여 VOO 로 (같은 날 사고팔기 없음)', () => {
  const st = led({ cash: { 'core.SPXL': 30000 }, val: { 'vault.VOO': 15000, 'core.TQQQ': 55000 }, pend: { 'core.SPXL': { act: 'buy', atD: '2026-12-29', sigD: '2026-12-28', why: 'core200' } } });
  near(M.v1Value(st).levPct, 55); near(M.v1Proj(st).levPct, 85);
  const L = M.lockPlan(st, '2026-12-28', '2026-12-29');
  near(L.ex, 15000); near(L.net, 15000); assert.equal(L.frac, 0); assert.deepEqual(L.ks, []);
  near(L.cut['core.SPXL'], 15000);
});

test('③ 🔒 딱 80% 도 확정 (→ 70%) · 79.9% 는 안 함', () => {
  const a = led({ val: { 'vault.VOO': 20000, 'core.TQQQ': 80000 } });
  const L = M.lockPlan(a, 'd', 'e'); near(L.ex, 10000); near(L.frac, 0.125, 1e-6);
  const b = led({ val: { 'vault.VOO': 20100, 'core.TQQQ': 79900 } });
  assert.equal(M.lockPlan(b, 'd', 'e'), null);
});

test('① 🎯 스윙(NVDL·TSLL)은 SPXL 200일선을 따름 (자기 선 아님) · 지훈 문구', () => {
  const src = read('app/js/stockmock.js');
  assert.match(src, /return \(R\.swing\[s\] \|\| 0\) > 0 && st\.dec\?\.SPXL\?\.hold === true;/);
  assert.equal(M.planText({ act: 'sell', sym: 'NVDL', why: 'swingSPXL' }), '📡 지훈: NVDL (SPXL 200일선 이탈) → 내일 시작가 전량 매도');
  assert.equal(M.planText({ act: 'sell', sym: 'SPXL', why: 'core200' }), '📡 지훈: SPXL 200일선 이탈 → 내일 시작가 전량 매도');
  assert.match(M.planText({ act: 'buy', sym: 'TQQQ', why: 'core200', usd: 500 }), /^🤖 태민: TQQQ 200일선 위 → 내일 시작가 대기 현금 \$500 매수$/);
  assert.match(M.planText({ act: 'trim', sym: 'TQQQ', usd: 1000 }), /^📡 지훈: 🔒 수익 확정/);
  assert.equal(M.stkBy({ kind: 'fill', side: 'buy' }), '🤖 태민'); assert.equal(M.stkBy({ kind: 'fill', side: 'sell' }), '📡 지훈'); assert.equal(M.stkBy({ kind: 'error' }), '🧠 아이');
});

test('🚨 전부 현금 = 레버리지만 (VOO 금고는 그대로)', () => {
  assert.deepEqual([...M.V1_SC.all], ['core', 'swing']);
  assert.match(read('app/js/stockmock.js'), /halted = \(st, w\) => w !== 'vault'/);
});

test('🧠 아이 부드러운 한도: 넘어도 규칙 주문은 통과 + ⚠ 표시 · 설정으로 바뀜', () => {
  const L = I.aiCfg({});
  assert.deepEqual(I.aiSoft(1000, L), { ord: 300, day: 1000 });
  assert.deepEqual(I.aiSoft(100000, L), { ord: 25000, day: 60000 });
  const o = { cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 5000, planUsd: 5000, px: 100, rule: true };
  const r = I.aiCheck(o, { total: 10000, bp: 6000, n: 0, daySum: 0, krwPerUsd: 1400, L });
  assert.equal(r.ok, true); assert.deepEqual(r.soft, ['1회']);
  const r2 = I.aiCheck(o, { total: 10000, bp: 6000, n: 0, daySum: 2000, krwPerUsd: 1400, L });
  assert.deepEqual(r2.soft, ['1회', '하루']);
  const L2 = I.aiCfg({ stockLimOrdPct: 60, stockLimOrdUSD: 0, stockSumAt: '07:30' }); assert.equal(L2.sumAt, '07:30');
  assert.deepEqual(I.aiCheck(o, { total: 10000, bp: 6000, n: 0, daySum: 0, L: L2 }).soft, []);
  assert.equal(I.aiCfg({ stockSumAt: '25:00' }).sumAt, '18:00'); assert.equal(I.aiCfg({ stockSumAt: 'off' }).sumAt, 'off');
});

test('🧠 아이 단단한 막기: 종목 밖 · 하루 12건 · 이상한 금액 · 계획 2% · 잔고보다 큼 · 1억원', () => {
  const base = { cid: 'pt-261229-VOO-B', sym: 'VOO', side: 'BUY', usd: 100, planUsd: 100, px: 100, rule: true }, ctx = { total: 10000, bp: 1000, n: 0, daySum: 0, sellable: 5 };
  const code = (o, c = {}) => I.aiCheck({ ...base, ...o }, { ...ctx, ...c }).code;
  assert.equal(code({ sym: 'TSLA' }), 'symbol');
  assert.equal(code({}, { n: 12 }), 'count');
  assert.equal(code({ usd: 0 }), 'amount'); assert.equal(code({ usd: NaN }), 'amount'); assert.equal(code({ side: 'X' }), 'amount');
  assert.equal(code({ usd: 103, planUsd: 100 }), 'plan');
  assert.equal(code({ usd: 2000, planUsd: 2000 }), 'bp');
  assert.equal(code({ side: 'SELL', qty: 6, planQty: 6, usd: undefined }), 'sellable');
  assert.equal(code({ rule: false }), 'notrule'); assert.equal(code({ cid: 'x-1' }), 'notrule');
  assert.equal(code({ usd: 80000, planUsd: 80000 }, { total: 1e6, bp: 1e6, krwPerUsd: 1400 }), 'krw');
  assert.equal(I.aiCheck(base, ctx).ok, true);
});

test('🧠 아이 장부 맞추기: 분할·반올림·작은 배당은 넣음 · 큰 입금은 기다림 · 설명 안 되는 차이만 막음', () => {
  const r = I.aiReconcile({ qty: { SPXL: 10, TQQQ: 3, VOO: 1 }, cash: 100 }, { qty: { SPXL: 30, TQQQ: 3.0005, VOO: 1 }, cash: 103 }, { total: 10000, px: { SPXL: { prev: 150, last: 50.4 } } });
  assert.equal(r.ok, true);
  // 🔒 검토: 값 증거 없는 '같은 수만큼 더 산 것'은 분할로 안 봄 → 막기
  const noPx = I.aiReconcile({ qty: { SPXL: 10 }, cash: 100 }, { qty: { SPXL: 20 }, cash: 100 }, { total: 10000 }); assert.equal(noPx.ok, false);
  const samePx = I.aiReconcile({ qty: { SPXL: 10 }, cash: 100 }, { qty: { SPXL: 20 }, cash: 100 }, { total: 10000, px: { SPXL: { prev: 150, last: 151 } } }); assert.equal(samePx.ok, false, '값이 그대로면 분할 아님');
  // 적어 둔 입금이 아직 안 들어옴 (원화 0 이어도) → 기다림 (막지 않음)
  const wait = I.aiReconcile({ qty: {}, cash: 1100 }, { qty: {}, cash: 100, krwUsd: 0 }, { depRecent: 1000 }); assert.equal(wait.ok, true); assert.equal(wait.fxNeed, 1000);
  assert.deepEqual(r.adopt.map(a => a.kind).sort(), ['div', 'round', 'split']);
  const big = I.aiReconcile({ qty: {}, cash: 100 }, { qty: {}, cash: 5100 }, { total: 10000 }); assert.equal(big.ok, true); assert.equal(big.extra, 5000);
  const fx = I.aiReconcile({ qty: {}, cash: 1100 }, { qty: {}, cash: 100, krwUsd: 1000 }, { depRecent: 1000 }); assert.equal(fx.ok, true); assert.equal(fx.fxNeed, 1000);
  const bad = I.aiReconcile({ qty: { SPXL: 10 }, cash: 100 }, { qty: { SPXL: 7 }, cash: 100 }); assert.equal(bad.ok, false); assert.equal(bad.diffs[0].sym, 'SPXL');
  assert.equal(I.aiReconcile({ qty: { SPXL: 10 }, cash: 100 }, { qty: { SPXL: 7 }, cash: 100 }, { skip: new Set(['SPXL']) }).ok, true, '체결 기다리는 종목은 안 봄');
  const lost = I.aiReconcile({ qty: {}, cash: 1000 }, { qty: {}, cash: 500 }); assert.equal(lost.ok, false);
});

test('🧠 하루 요약: 시각(기본 18:00 · 바꿈 · 끔) · 보유 종목 수량·평단·손익·비중·200일선 · 정상 작동', () => {
  assert.equal(I.aiSumDue({ kstDate: '2026-12-29', kstHm: '17:59' }), false);
  assert.equal(I.aiSumDue({ kstDate: '2026-12-29', kstHm: '18:00' }), true);
  assert.equal(I.aiSumDue({ kstDate: '2026-12-29', kstHm: '18:30', sentD: '2026-12-29' }), false);
  assert.equal(I.aiSumDue({ kstDate: '2026-12-29', kstHm: '07:31', at: '07:30' }), true);
  assert.equal(I.aiSumDue({ kstDate: '2026-12-29', kstHm: '23:00', at: 'off' }), false);
  const st = led({ cash: { 'vault.VOO': 500 }, val: { 'vault.VOO': 3000, 'core.SPXL': 5000 } });
  st.deps = [{ id: 'a', usd: 7000 }];
  const s = M.stkSummary(st, Date.parse('2026-12-29T09:00:00Z'), { mode: '실전', late: true });
  assert.match(s, /^🧠 아이 요약 \(12\/29 18:00\) \(늦음\) · 실전/);
  assert.match(s, /SPXL 50주 · 평단 \$80 · \$5,000 · 손익 \+25\.0?%/); assert.match(s, /비중 59%/); assert.match(s, /200일선 11\.1% 위/);
  assert.match(s, /대기 현금 \$500 · 전체 \$8,500 · 넣은 돈 \$7,000/); assert.match(s, /레버리지 58\.8%/); assert.match(s, /정상 작동 ✅/);
});

test('🔑 주문 모양: 매도·🔒 줄이기 먼저 → 매수 (금액) → 🔒 VOO 매수는 줄이기 체결 뒤 · 같은 종목 한 번 · 번호 규칙', () => {
  const st = led({ cash: { 'vault.VOO': 2000, 'core.SPXL': 1000 }, val: { 'core.TQQQ': 8000, 'swing.NVDL': 3000 }, pend: {
    'swing.NVDL': { act: 'sell', atD: '2026-12-29', why: 'swingSPXL' }, 'core.TQQQ': { act: 'trim', frac: 0.25, atD: '2026-12-29' },
    'core.SPXL': { act: 'buy', atD: '2026-12-29', why: 'core200' }, 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault', lock: true } } });
  const a = LV.liveOrders(st, '2026-12-29');
  assert.deepEqual(a.map(o => [o.sym, o.side, o.kind, o.cid]), [['NVDL', 'SELL', 'sell', 'pt-261229-NVDL-S'], ['TQQQ', 'SELL', 'trim', 'pt-261229-TQQQ-T'], ['SPXL', 'BUY', 'buy', 'pt-261229-SPXL-B']]);
  assert.equal(a[0].qty, 30); assert.equal(a[1].qty, 20); assert.equal(a[2].usd, 1000); assert.equal(a[2].qty, undefined);
  delete st.pend['core.TQQQ']; delete st.pend['swing.NVDL'];
  const b = LV.liveOrders(st, '2026-12-29');
  assert.deepEqual(b.map(o => o.cid), ['pt-261229-SPXL-B', 'pt-261229-VOO-L']);
  assert.ok(b.every(o => /^[A-Za-z0-9_-]{1,36}$/.test(o.cid)));
  assert.equal(LV.liveOrders(st, '2026-12-29', { trimsOpen: true }).length, 1, '줄이기 주문이 열려 있으면 VOO 확정 매수는 기다림');
});

// 가짜 토스 (runner 의 __ptToss 자리)
function fakeToss(st, o = {}) {
  const calls = [], orders = new Map();
  const hold = () => M.V1.keys.map(([w, s]) => ({ sym: s, qty: st.w[w][s].qty, avg: 80, last: 100 })).filter(h => h.qty > 0);
  const cash = () => M.V1.keys.reduce((a, [w, s]) => a + st.w[w][s].cash, 0);
  const fn = async (op, arg) => {
    calls.push([op, arg]);
    if (op === 'snap') return { ok: true, hold: o.hold || hold(), usd: o.usd ?? cash(), krw: 0, fx: 1400, open: [], mkt: { ok: true }, n: o.n || 0 };
    if (op === 'plan') return { ok: true, n: arg.items.length };
    if (op === 'sellable') return { ok: true, qty: (o.hold || hold()).find(h => h.sym === arg.sym)?.qty || 0 };
    if (op === 'order') { orders.set(arg.cid, arg); return o.order ? o.order(arg) : { ok: true, orderId: 'o' + orders.size }; }
    if (op === 'get') { const x = orders.get(arg.cid); return o.get ? o.get(x) : { ok: true, status: 'PENDING' }; }
    if (op === 'cancelOwn') return { ok: true, n: 1 };
    return { ok: false };
  };
  return { fn, calls, orders };
}
const NOW = Date.parse('2026-12-29T16:00:00Z'); // 뉴욕 11:00 (정규장 안 · 접수 시간 안)
function liveSt(o) { const st = led(o); st.lastD = M.lastDecided(NOW); st.live = { on: true, orders: {}, day: { d: '', n: 0, sum: 0 }, block: null, extra: 0, fxNeed: 0, fxD: '', rep: [] }; st.mode = 'live'; return st; }

test('🔑 실전 한 번: 한도 넘어도 규칙 주문은 자동 실행 + 사후 보고 ⚠ (승인 단계 없음)', async () => {
  const st = liveSt({ cash: { 'vault.VOO': 3000 }, val: { 'core.SPXL': 7000 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' } } });
  // 🔒 검토: 살 수 있는 달러가 매수 금액과 딱 같으면 수수료 자리 0.3% 를 남기고 냄 (계획과 2% 안 · 막지 않음)
  { const s2 = structuredClone(st), T2 = fakeToss(s2); const r2 = await LV.liveRun({ st: s2, now: NOW, cfg: { stockLive: true }, toss: T2.fn }); assert.deepEqual(r2.urgent, []); assert.equal([...T2.orders.values()][0].usd, 2991.02); }
  const T = fakeToss(st, { usd: 3100 });
  const r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.deepEqual(r.urgent, []);
  assert.deepEqual([...T.orders.values()].map(o => [o.cid, o.side, o.usd]), [['pt-261229-VOO-B', 'BUY', 3000]]);
  assert.ok(r.rep.some(x => x.startsWith('🤖 태민: 📤 주문 VOO 매수 $3,000') && x.includes(I.SOFT_TXT)), r.rep.join('\n'));
  assert.equal(r.st.live.day.n, 1);
  const again = await LV.liveRun({ st: r.st, now: NOW + 60e3, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(T.orders.size, 1, '같은 장 같은 종목 두 번 없음'); assert.equal(again.urgent.length, 0);
  assert.doesNotMatch(read('app/js/stocklive.js') + read('app/js/stockinspect.js'), /승인 대기|approve|stockApprove/);
});

test('🔑 실전: 하루 12건 · 장부≠잔고 → 🚨 주문 멈춤 (긴급) · 주문 안 냄 · 다시 시작은 까닭이 풀렸을 때만', async () => {
  const mk = () => liveSt({ cash: { 'vault.VOO': 300 }, val: { 'core.SPXL': 7000 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' } } });
  let st = mk(), T = fakeToss(st, { n: 12 });
  let r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(T.orders.size, 0); assert.match(r.urgent[0], /^🚨 🧠 아이: 주문 멈춤 — 하루 12건 넘음/);
  st = mk(); T = fakeToss(st, { hold: [{ sym: 'SPXL', qty: 60, avg: 80, last: 100 }] });
  r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(T.orders.size, 0); assert.deepEqual(r.urgent, [], 'v228.177: 한 번 안 맞음은 주문만 쉼 (두 번 연속이면 🚨)');
  r = await LV.liveRun({ st: r.st, now: NOW + 30e3, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(T.orders.size, 0); assert.match(r.urgent[0], /주문 멈춤 — 장부 ≠ 토스 실제 잔고 — SPXL 장부 70주 · 토스 60주/);
  const r2 = await LV.liveRun({ st: r.st, now: NOW + 60e3, cfg: { stockLive: true, stockAiResume: 'r1' }, toss: T.fn });
  assert.ok(r2.st.live.block, '까닭이 남으면 안 풂'); assert.ok(r2.notes.some(x => x.includes('다시 시작 못 함')));
  const T2 = fakeToss(r2.st);
  const r3 = await LV.liveRun({ st: r2.st, now: NOW + 120e3, cfg: { stockLive: true, stockAiResume: 'r2' }, toss: T2.fn });
  assert.equal(r3.st.live.block, null); assert.equal(T2.orders.size, 1);
});

test('🔑 실전: 달러 모자라면 매수 미룸 (막지 않음) + 💱 환전 필요 하루 한 번 · 접수 시간 밖이면 안 냄', async () => {
  const st = liveSt({ cash: { 'vault.VOO': 300, 'core.SPXL': 500 }, val: { 'core.TQQQ': 7000 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' }, 'core.SPXL': { act: 'buy', atD: '2026-12-29', why: 'core200' } } });
  st.deps = [{ id: 'm1', usd: 500, at: NOW - 864e5, src: 'manual' }]; // 적어 둔 입금 $500 이 아직 원화 (토스 앱에서 환전 전)
  const T = fakeToss(st, { usd: 300 }); T.krw = 1; const f0 = T.fn; T.fn = async (op, a) => (op === 'snap' ? { ...(await f0(op, a)), krw: 700000, fx: 1400 } : f0(op, a));
  const r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.deepEqual(r.urgent, []);
  assert.deepEqual([...T.orders.keys()], ['pt-261229-VOO-B']);
  assert.ok(r.notes.some(x => /^💱 환전 필요: \$500 부족 \(토스 앱에서 환전\)/.test(x)), r.notes.join('\n'));
  assert.equal(r.st.live.fxNeed, 500); assert.equal(r.st.live.block, null);
  const r1 = await LV.liveRun({ st: r.st, now: NOW + 60e3, cfg: { stockLive: true }, toss: T.fn });
  assert.ok(!r1.notes.some(x => x.startsWith('💱')), '하루 한 번');
  const pre = liveSt({ cash: { 'vault.VOO': 300 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' } } });
  const T2 = fakeToss(pre);
  await LV.liveRun({ st: pre, now: Date.parse('2026-12-29T14:32:00Z'), cfg: { stockLive: true }, toss: T2.fn }); // 개장 2분 뒤
  await LV.liveRun({ st: pre, now: Date.parse('2026-12-29T20:00:00Z'), cfg: { stockLive: true }, toss: T2.fn }); // 마감 60분 전
  assert.equal(T2.orders.size, 0);
});

test('🔑 실전: 🔒 줄이기 체결 → 그 돈은 금고로 → 그 뒤에 VOO 확정 매수 · 실전 끄기 = 이 앱 주문만 취소', async () => {
  const st = liveSt({ cash: { 'vault.VOO': 0 }, val: { 'vault.VOO': 1000, 'core.TQQQ': 8000 }, pend: { 'core.TQQQ': { act: 'trim', frac: 0.25, atD: '2026-12-29', why: 'lock' }, 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault', lock: true } } });
  const T = fakeToss(st);
  let r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.deepEqual([...T.orders.keys()], ['pt-261229-TQQQ-T']);
  r = await LV.liveRun({ st: r.st, now: NOW + 60e3, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(T.orders.size, 1, '줄이기 체결 전엔 VOO 확정 매수 안 함');
  const T2 = fakeToss({ w: { vault: { VOO: { cash: 1999, qty: 10 } }, core: { SPXL: { cash: 0, qty: 0 }, TQQQ: { cash: 0, qty: 60 } }, swing: { NVDL: { cash: 0, qty: 0 }, TSLL: { cash: 0, qty: 0 } } } }, { usd: 2100, get: () => ({ ok: true, status: 'FILLED', filledQty: 20, avgPx: 100, filledUSD: 2000, comm: 1, tax: 0 }) });
  T2.orders.set('pt-261229-TQQQ-T', { qty: 20 });
  r = await LV.liveRun({ st: r.st, now: NOW + 120e3, cfg: { stockLive: true }, toss: T2.fn });
  assert.equal(r.st.w.vault.VOO.cash, 1999, '줄이기 돈(수수료 뺀) → 금고'); assert.ok(T2.orders.has('pt-261229-VOO-L'), [...T2.orders.keys()].join());
  assert.ok(r.rep.some(x => x.startsWith('📡 지훈: ✅ 체결 TQQQ 매도 20주')));
  assert.ok(r.rep.some(x => x.startsWith('🤖 태민: 📤 주문 VOO 매수 $1,999')));
  const off = await LV.liveOff(r.st, T2.fn); assert.equal(off.n, 1); assert.equal(off.st.live.on, false); assert.equal(off.ok, true); assert.equal(off.st.live.cancelPend, false);
  // 🔒 검토: 취소 실패는 조용히 넘어가지 않음 → cancelPend 로 남아 다음 확인 때 다시
  const bad = await LV.liveOff(structuredClone(r.st), async () => ({ ok: false, why: '서버 모드 꺼짐' })); assert.equal(bad.ok, false); assert.equal(bad.st.live.cancelPend, true); assert.match(bad.why, /서버 모드/);
});

test('🔒 검토: runner 가 모르는 주문은 36시간 뒤 닫고 잔고로 확인 · 같은 조회 오류 알림은 하루 한 번', async () => {
  const st = liveSt({ val: { 'core.SPXL': 1000 } });
  st.live.orders['pt-261227-SPXL-S'] = { cid: 'pt-261227-SPXL-S', k: 'core.SPXL', sym: 'SPXL', side: 'SELL', kind: 'sell', d: '2026-12-27', at: NOW - 48 * 3600e3, status: 'SUBMITTED' };
  const T = fakeToss(st, { get: () => ({ ok: false, why: '이 앱 주문 아님' }) });
  const r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(r.st.live.orders['pt-261227-SPXL-S'].final, true); assert.equal(r.st.live.orders['pt-261227-SPXL-S'].status, 'UNKNOWN');
  const down = async op => (op === 'snap' ? { ok: false, why: '토스 응답 없음' } : { ok: true });
  const a = await LV.liveRun({ st: r.st, now: NOW, cfg: { stockLive: true }, toss: down });
  assert.equal(a.notes.filter(x => /토스 조회 못 함/.test(x)).length, 1);
  const b = await LV.liveRun({ st: a.st, now: NOW + 600e3, cfg: { stockLive: true }, toss: down });
  assert.equal(b.notes.filter(x => /토스 조회 못 함/.test(x)).length, 0, '같은 날 같은 오류는 다시 안 보냄');
});

test('🔒 검토: 분할을 장부에 넣으면 지난 종가도 분할 뒤 값으로 (일봉 분할 맞춤이 두 번 곱하지 않음)', async () => {
  const st = liveSt({ val: { 'core.SPXL': 1500 } }); // SPXL 값 100 × 15주
  st.px.SPXL = { d: st.lastD, c: 200 };
  const q0 = st.w.core.SPXL.qty;
  const T = fakeToss(st, { hold: [{ sym: 'SPXL', qty: q0 * 2, avg: 40, last: 100 }] });
  const r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: T.fn });
  assert.equal(r.urgent.length, 0, r.urgent.join()); assert.equal(r.st.w.core.SPXL.qty, q0 * 2); assert.equal(r.st.px.SPXL.c, 100);
  assert.ok(r.notes.some(x => /✂ SPXL 분할 2:1/.test(x)));
});

test('🔒 검토: 백업 불러오기는 실전 켜기·장부 맞추기·다시 시작 칸을 바꾸지 않음', async () => {
  const B = await import('../../app/js/backup.js');
  assert.deepEqual([...B.LIVE_CTL_KEYS], ['stockLive', 'stockLiveAdopt', 'stockAiResume']);
  const mem = new Map([['pt.settings', JSON.stringify({ stockLive: false })]]);
  const ls = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
  const r = B.restoreBackup({ app: B.BACKUP_APP, data: { settings: JSON.stringify({ stockLive: true, stockLiveAdopt: 'aOLD', stockAiResume: 'rOLD' }) } }, ls);
  assert.equal(r.ok, true, r.why);
  const o = JSON.parse([...mem.entries()].find(([k]) => /settings$/.test(k))[1]);
  assert.equal(o.stockLive, false); assert.equal('stockLiveAdopt' in o, false); assert.equal('stockAiResume' in o, false);
});

test('🔑 켜는 길: 토스 확인 ✅ → 실전 켜기 → 장부 맞춤 (승인 단계 없음) · 장부 맞추기 = 토스 잔고', () => {
  assert.equal(LV.liveGate({}).step, 1);
  assert.equal(LV.liveGate({ check: { ok: true } }).step, 2);
  assert.equal(LV.liveGate({ check: { ok: true }, on: true }).step, 3);
  const st = LV.liveAdopt({ hold: [{ sym: 'SPXL', qty: 10, avg: 90, last: 100 }, { sym: 'TSLA', qty: 5, avg: 1, last: 1 }], usd: 1000 }, { lastD: '2026-12-28', px: { SPXL: { c: 100 } } }, NOW, LV.liveCfg({}));
  assert.equal(st.w.core.SPXL.qty, 10); assert.equal(st.w.vault.VOO.cash, 300); assert.equal(st.w.core.SPXL.cash, 300); assert.equal(st.w.core.TQQQ.cash, 200); assert.equal(st.w.swing.NVDL.cash, 200);
  assert.ok(!JSON.stringify(st.w).includes('TSLA'), '허용 종목 밖은 장부에 안 넣음');
  assert.equal(LV.liveGate({ check: { ok: true }, on: true, st }).ok, true);
  assert.equal(LV.liveCfg({ stockLive: 'true' }).on, false, '정확히 true 만');
});

test('📡 지훈 B1 잠깐 들름: 매도 계획·체결 때 · 30초 뒤 저절로 나감', () => {
  assert.equal(V.stkVisitText([{ kind: 'plan', act: 'buy', sym: 'VOO' }]), '');
  assert.match(V.stkVisitText([{ kind: 'plan', act: 'sell', sym: 'SPXL' }]), /SPXL 전량 매도/);
  assert.match(V.stkVisitText(['📡 지훈: ✅ 체결 SPXL 매도 1주']), /^📡 /);
  V.stkVisitPing('SPXL 매도', 1000);
  assert.equal(V.stkVisitNow(1000 + 1000).phase, 'in'); assert.equal(V.stkVisitNow(1000 + 10e3).phase, 'stand'); assert.equal(V.stkVisitNow(1000 + 28e3).phase, 'out');
  assert.equal(V.stkVisitNow(1000 + 30e3), null); assert.equal(V.stkVisitNow(1000 + 31e3), null);
  const lab = read('app/js/lab3d.js'); assert.match(lab, /visStep\(\)/); assert.match(lab, /import \{ stkVisitNow \} from '\.\/stkvisit\.js'/);
});

test('🔒 고정 파일·코인 코드 안 건드림 · 앱엔 토스 키·주문 길 없음 · 설정·백업·sw 연결', () => {
  const pinned = ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js', 'app/js/sellmeet.js'];
  const root = new URL('../../', import.meta.url).pathname;
  let diff = '';
  try { diff = execFileSync('git', ['-C', root, 'diff', '--name-only', '5fe2ab1', '--', ...pinned], { encoding: 'utf8' }); } catch { diff = ''; }
  assert.equal(diff.trim(), '', '고정 파일 바뀜: ' + diff);
  for (const f of ['app/js/stocklive.js', 'app/js/stockinspect.js', 'app/js/stkvisit.js']) assert.doesNotMatch(read(f), /fetch\(|XMLHttpRequest|oauth2|Authorization|withdraw|transfer|\/api\/v1\//i, f);
  const main = read('app/js/main.js');
  assert.match(main, /if \(!SRV_HOST\) return null;/); assert.match(main, /globalThis\.__ptToss/);
  assert.doesNotMatch(main, /confirmHighValueOrder/); assert.doesNotMatch(read('server/toss.mjs'), /confirmHighValueOrder:/);
  const store = read('app/js/store.js'); for (const k of ['stockLive: false', 'stockLimOrdPct: 25', 'stockLimDayPct: 60', 'stockLimOrdUSD: 300', 'stockLimDayUSD: 1000', "stockSumAt: '18:00'"]) assert.ok(store.includes(k), k);
  const html = read('app/index.html'); for (const k of ['stockSumAt', 'stockLimOrdPct', 'stockLimDayPct', 'stockLimOrdUSD', 'stockLimDayUSD', 'stockLiveDcaUSD']) assert.match(html, new RegExp(`name="${k}"`));
  assert.match(read('app/js/backup.js'), /'stockLive'[,\]]/);
  const sw = read('app/sw.js'); for (const f of ['stockinspect.js', 'stocklive.js', 'stkvisit.js']) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(read('app/js/stockmock.js'), /if \(STOCK_MODE !== 'mock' \|\| LIVE_ALLOWED !== false\) throw/);
});
