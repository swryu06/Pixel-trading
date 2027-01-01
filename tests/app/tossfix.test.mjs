// 🔴 v228.177 토스 실전 점검 고침 (앱 쪽) — 점검(가짜 토스로 여러 날) 에서 찾은 🔴 20개 · 항목마다 재현 → 고친 뒤 통과
//  서버 쪽(주문 목록으로 찾기·401·토큰·달력·계획 파일·취소 셈)은 tests/server/tossfix.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('../../app/js/stockmock.js');
const I = await import('../../app/js/stockinspect.js');
const LV = await import('../../app/js/stocklive.js');
const CTL = await import('../../app/js/stocklivectl.js');
const SEATS = await import('../../app/js/stockseats.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const NOW = Date.parse('2026-12-29T16:00:00Z'); // 뉴욕 11:00 (접수 시간 안)
function led({ cash = {}, val = {}, pend = {}, hold = {} } = {}) {
  const st = M.v1Blank(Date.parse('2026-12-29T16:00:00Z'), M.v1Cfg({}));
  for (const s of M.V1.syms) st.px[s] = { d: '2026-12-28', c: 100 };
  for (const [w, s] of M.V1.keys) { const k = `${w}.${s}`; st.w[w][s] = { cash: cash[k] || 0, qty: (val[k] || 0) / 100, avgCost: 80 }; }
  st.dec = Object.fromEntries(M.V1.syms.map(s => [s, { d: '2026-12-28', close: 100, sma: 90, distPct: 11.1, hold: hold[s] ?? true }]));
  st.pend = structuredClone(pend);
  return st;
}
function liveSt(o) { const st = led(o); st.lastD = M.lastDecided(NOW); st.live = { on: true, orders: {}, day: { d: '', n: 0, sum: 0 }, block: null, extra: 0, fxNeed: 0, fxD: '', rep: [] }; st.mode = 'live'; return st; }
// 가짜 토스 (자기 잔고 · 시장가는 바로 체결 · 값 100)
function broker({ hold = {}, usd = 0, krw = 0, fx = 1400 } = {}) {
  const B = { hold: { ...hold }, usd, krw, fx, orders: new Map(), calls: [] };
  B.fn = async (op, arg) => {
    B.calls.push([op, arg]);
    if (B.hook) { const h = await B.hook(op, arg); if (h !== undefined) return h; }
    if (op === 'snap') return { ok: true, hold: Object.entries(B.hold).filter(([, q]) => q > 0).map(([sym, qty]) => ({ sym, qty, avg: 80, last: 100 })), usd: B.usd, krw: B.krw, fx: B.fx, open: [], mkt: { ok: true }, n: 0 };
    if (op === 'plan') return { ok: true, n: arg.items.length };
    if (op === 'sellable') return { ok: true, qty: B.hold[arg.sym] || 0 };
    if (op === 'order') {
      if (B.orders.has(arg.cid)) return { ok: true, orderId: B.orders.get(arg.cid).id, again: true };
      const id = 'o' + (B.orders.size + 1);
      if (arg.side === 'BUY') { const q = arg.usd / 100; B.usd -= arg.usd; B.hold[arg.sym] = (B.hold[arg.sym] || 0) + q; B.orders.set(arg.cid, { id, ...arg, fq: q, fu: arg.usd }); }
      else { B.usd += arg.qty * 100; B.hold[arg.sym] -= arg.qty; B.orders.set(arg.cid, { id, ...arg, fq: arg.qty, fu: arg.qty * 100 }); }
      return { ok: true, orderId: id };
    }
    if (op === 'get') { const x = B.orders.get(arg.cid); return x ? { ok: true, status: 'FILLED', filledQty: x.fq, avgPx: 100, filledUSD: x.fu, comm: 0, tax: 0 } : { ok: false, code: 'none', none: true, why: '이 앱 주문 아님 (토스에 안 냄)' }; }
    if (op === 'cancelOwn') return { ok: true, n: 0, fail: 0, left: 0, wait: 0, unk: 0 };
    if (op === 'tx') return { ok: true, list: B.tx || [] };
    return { ok: false };
  };
  return B;
}
const memIO = () => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? structuredClone(m.get(k)) : d), save: (k, v) => m.set(k, structuredClone(v)) }; };
const cashOf = st => M.V1.keys.reduce((a, [w, s]) => a + st.w[w][s].cash, 0);
const run = (st, B, now = NOW, cfg = { stockLive: true }, save = null) => LV.liveRun({ st, now, cfg, toss: B.fn, save });

test('1 주문 응답을 못 받고 페이지가 꺼져도: 보내기 전에 장부에 먼저 적음 → 다음 실행이 토스에서 그 번호로 찾아 체결을 장부에 (🚨 없음)', async () => {
  const st0 = liveSt({ cash: { 'core.SPXL': 1000 }, val: { 'core.TQQQ': 5000, 'vault.VOO': 4000 }, pend: { 'core.SPXL': { act: 'buy', atD: '2026-12-29', why: 'core200' } } });
  const B = broker({ hold: { TQQQ: 50, VOO: 40 }, usd: 1000 });
  let disk = structuredClone(st0);
  // 주문은 토스에 들어갔지만 답이 오기 전에 페이지가 죽음 (throw)
  const f = B.fn; B.fn = async (op, a) => { const r = await f(op, a); if (op === 'order') throw new Error('page crashed'); return r; };
  await assert.rejects(LV.liveRun({ st: structuredClone(st0), now: NOW, cfg: { stockLive: true }, toss: B.fn, save: s => { disk = structuredClone(s); } }));
  assert.equal(disk.live.orders['pt-261229-SPXL-B']?.status, 'SENDING', '보내기 전에 저장됨');
  B.fn = f;
  const r2 = await run(structuredClone(disk), B, NOW + 2 * 60e3);
  assert.deepEqual(r2.urgent, []); assert.equal(r2.st.live.block, null); assert.equal(r2.st.live.mis, 0);
  assert.equal(r2.st.w.core.SPXL.qty, 9.97); assert.ok(r2.rep.some(x => /✅ 체결 SPXL 매수/.test(x)));
  assert.equal(B.orders.size, 1, '두 번 안 냄');
  // 토스에 안 들어간 '보냄' 기록 → 닫고 같은 번호로 다시 냄
  const s3 = structuredClone(st0); s3.live.orders['pt-261229-SPXL-B'] = { cid: 'pt-261229-SPXL-B', k: 'core.SPXL', sym: 'SPXL', side: 'BUY', kind: 'buy', d: '2026-12-29', usd: 1000, at: NOW - 60e3, status: 'SENDING' }; s3.pend['core.SPXL'].cid = 'pt-261229-SPXL-B'; s3.live.day = { d: '2026-12-29', n: 1, sum: 1000 };
  const B3 = broker({ hold: { TQQQ: 50, VOO: 40 }, usd: 1000 });
  const r3 = await run(s3, B3);
  assert.ok(r3.notes.some(x => /토스에 안 들어갔어요/.test(x))); assert.equal(B3.orders.size, 1, '다시 냄'); assert.equal(r3.st.live.day.n, 1);
});

test('2 1억원 넘을 주문은 9천만원 이하 조각으로 (조각마다 번호 다름 · confirmHighValueOrder 안 보냄) · 다 체결되면 계획 닫힘', async () => {
  const st = liveSt({ cash: { 'vault.VOO': 150000 }, val: { 'core.TQQQ': 100000 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' } } });
  const B = broker({ hold: { TQQQ: 1000 }, usd: 160000, fx: 1400 });
  const r = await run(st, B);
  assert.deepEqual(r.urgent, []);
  const os = [...B.orders.values()];
  assert.ok(os.length >= 3, `조각 ${os.length}`); assert.equal(new Set(os.map(o => o.cid)).size, os.length);
  for (const o of os) { assert.ok(o.usd * 1600 <= 9e7 + 1, `${o.usd}`); assert.ok(!('confirmHighValueOrder' in o)); assert.match(o.cid, /^pt-[A-Za-z0-9_-]{4,33}$/); }
  assert.ok(Math.abs(os.reduce((a, o) => a + o.usd, 0) - 150000) < 600, '합은 계획 그대로 (수수료 자리만)');
  const plan = B.calls.find(([op]) => op === 'plan')[1]; assert.deepEqual(plan.items.map(x => x.cid).sort(), os.map(o => o.cid).sort(), '조각마다 계획');
  const r2 = await run(r.st, B, NOW + 120e3);
  assert.equal(r2.st.pend['vault.VOO'], undefined, '다 체결 → 계획 닫힘'); assert.ok(r2.st.w.vault.VOO.cash < 1000);
  assert.deepEqual(LV.liveSplit([{ cid: 'pt-261229-SPXL-S', side: 'SELL', qty: 1000, px: 100, sym: 'SPXL' }], 1400).map(o => o.qty).reduce((a, b) => a + b, 0), 1000);
});

test('3 장부 맞추기: 그때까지 적어 둔 입금은 이미 반영 → 다음 실행에 두 번 안 더함 (🚨 없음)', async () => {
  const now = Date.parse('2026-12-29T22:00:00Z');
  const cfg = { stockLive: true, stockLiveAdopt: 'a2', stockLiveDeps: [{ id: 'm1', usd: 1000, at: now - 30 * 864e5 }, { id: 'm2', usd: 500, at: now - 3 * 864e5 }] };
  const base = led(); base.lastD = '2026-12-28';
  const B = broker({ usd: 1500 });
  const st = LV.liveAdopt(await B.fn('snap'), base, now, LV.liveCfg(cfg));
  assert.deepEqual(st.depSeen, ['m1', 'm2']);
  const r = await run(st, B, now + 60e3, cfg);
  assert.equal(Math.round(cashOf(r.st)), 1500); assert.equal(r.st.live.block, null); assert.deepEqual(r.urgent, []);
  assert.equal(M.v1Due(r.st, now + 60e3, M.v1Cfg({ stockDeps: cfg.stockLiveDeps })) === 'deposit', false);
});

test('4 서버 장부가 없어져도 오래된 장부 맞추기 요청으로 혼자 맞추지 않음 → 🚨 만 (방금 누른 요청은 맞춤)', async () => {
  const t = NOW, io = memIO(), tgs = [];
  io.save('stockMock', (() => { const b = led(); b.lastD = '2026-12-28'; return b; })());
  let cfg = { stockMock: true, stockLive: true, stockLiveAdopt: `a${(t - 5 * 864e5).toString(36)}` };
  const B = broker({ hold: { TQQQ: 50 }, usd: 6000 }); const f = B.fn; B.fn = async (op, a) => (op === 'check' ? { ok: true, acct: { mask: '1**' } } : f(op, a));
  const R = M.makeStockMock({ io, cfg: () => cfg, writer: () => true, tg: (x, k) => { tgs.push([k, x]); return true; }, now: () => t, tossRun: B.fn, setI: () => 0 });
  await R.kick();
  assert.equal(io.m.has('stockLive'), false, '혼자 안 맞춤'); assert.ok(tgs.some(([k, x]) => /^stklost:/.test(k) && /^🚨/.test(x)));
  assert.ok(!B.calls.some(([op]) => op === 'order'));
  assert.equal(LV.adoptFresh(`a${(t - 60e3).toString(36)}`, t), true); assert.equal(LV.adoptFresh(`a${(t - 7 * 3600e3).toString(36)}`, t), false);
  cfg = { ...cfg, stockLiveAdopt: `a${(t - 60e3).toString(36)}` };
  await R.kick();
  assert.equal(io.m.get('stockLive')?.live?.on, true, '방금 누른 요청은 맞춤');
  assert.match(read('server/runner.mjs'), /'stockLive', 'stockKr'\]/, '서버 사본에 실전 장부 (🇰🇷 v228.183 국내 3칸 장부도)');
  const BK = await import('../../app/js/backup.js'); // 백업: 실전 장부 · 📒 실현손익(stockLiveTax)은 pt. 칸이라 그대로 들어감
  assert.ok(BK.LEVER_KEYS.includes('stockLive')); assert.ok(!BK.SKIP.has('stockLiveTax') && !BK.DEV_ONLY.has('stockLiveTax'));
});

test('5 실전 끄기: 취소 실패·남은 열린 주문·확인 중 주문이 있으면 성공 아님 (다음 확인 때 다시)', async () => {
  for (const r0 of [{ ok: false, n: 0, fail: 1, why: '취소 실패 1건 (시간 초과)' }, { ok: true, n: 1, left: 1 }, { ok: true, n: 0, unk: 1 }]) {
    const st = liveSt({}); const r = await LV.liveOff(st, async () => r0, NOW);
    assert.equal(r.ok, false, JSON.stringify(r0)); assert.equal(r.st.live.cancelPend, true); assert.ok(r.why);
  }
  const ok = await LV.liveOff(liveSt({}), async () => ({ ok: true, n: 2, fail: 0, left: 0, wait: 1, unk: 0 }), NOW);
  assert.equal(ok.ok, true); assert.equal(ok.wait, 1);
});

test('6 다 판 뒤 0.0001주 이하 자투리: 0 으로 보고 토스에 맞춤 → 다음 날 🚨 이상한 금액 없음 · 🔒 VOO 매수 안 막음', async () => {
  const st = liveSt({ val: { 'core.SPXL': 1000 }, pend: { 'core.SPXL': { act: 'sell', atD: '2026-12-29', why: 'core200' } } });
  st.w.core.SPXL.qty = 10.00005;
  const B = broker({ hold: { SPXL: 10 } });
  const r0 = await run(st, B);
  assert.equal(r0.st.w.core.SPXL.qty, 10, '토스 값으로 맞춤'); assert.equal([...B.orders.values()][0].qty, 10);
  const r = await run(r0.st, B, NOW + 120e3);
  assert.equal(r.st.w.core.SPXL.qty, 0); assert.equal(r.st.pend['core.SPXL'], undefined);
  const r2 = await run(r.st, B, NOW + 864e5);
  assert.deepEqual(r2.urgent, []); assert.equal(r2.st.live.block, null);
  const s2 = liveSt({ cash: { 'vault.VOO': 5000 }, pend: { 'core.SPXL': { act: 'sell', atD: '2026-12-29', why: 'core200' }, 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault', lock: true } } });
  s2.w.core.SPXL.qty = 5e-7;
  assert.deepEqual(LV.liveOrders(s2, '2026-12-29').map(o => o.sym), ['VOO']);
});

const C = await import('../../app/js/stockcore.js');
function mkBars(endD, n, pf) {
  const out = []; let t = Date.parse(endD + 'T12:00:00Z');
  while (out.length < n) { const d = new Date(t).toISOString().slice(0, 10), wd = new Date(t).getUTCDay(); if (wd > 0 && wd < 6 && C.usDaySessions(d)) out.unshift({ d }); t -= 864e5; }
  out.forEach((b, i) => { const p = pf(i, b.d); b.o = p; b.c = p; b.ac = p; b.h = p; b.l = p; });
  return out;
}
const barsAll = (endD, pfs = {}) => Object.fromEntries(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'QQQ'].map(s => [s, mkBars(endD, 260, pfs[s] || (i => 100 + i * 0.1))]));

test('7 작은 입금이 배당으로 잡혀도: 나중에 입금으로 기록하면 되돌림 (두 번 안 셈) · 토스 거래내역이 입금이면 배당으로 안 넣음', async () => {
  const now = Date.parse('2026-12-29T22:00:00Z'), bars = barsAll('2026-12-29');
  const base = M.v1Init({ barsBy: bars, now, cfg: M.v1Cfg({}) });
  const T = { hold: { VOO: 240, SPXL: 320, TQQQ: 200, NVDL: 40 } };
  const B = broker({ hold: T.hold, usd: 0 }); const f = B.fn;
  B.fn = async (op, a) => (op === 'snap' ? { ...(await f(op, a)), hold: Object.entries(T.hold).map(([sym, qty]) => ({ sym, qty, avg: 100, last: base.px[sym].c })), mkt: { ok: false } } : f(op, a));
  let cfg = { stockLive: true, stockLiveAdopt: 'a1', stockLiveDeps: [] };
  const st = LV.liveAdopt(await B.fn('snap'), base, now, LV.liveCfg(cfg));
  B.usd = 300; // 적립 $300 이 '이번 달 적립' 기록 전에 먼저 들어옴
  const r = await LV.liveRun({ st, barsBy: bars, now: now + 60e3, cfg, toss: B.fn });
  assert.ok(r.notes.some(x => /배당·이자 \$300/.test(x))); assert.equal(r.st.live.divQ.length, 1);
  cfg = { ...cfg, stockLiveDeps: [{ id: 'm1', usd: 300, at: now + 120e3 }] };
  const r2 = await LV.liveRun({ st: r.st, barsBy: bars, now: now + 180e3, cfg, toss: B.fn });
  assert.equal(Math.round(cashOf(r2.st)), 300, '두 번 안 셈'); assert.ok(r2.notes.some(x => /배당이 아니라 입금/.test(x)));
  const r3 = await LV.liveRun({ st: r2.st, barsBy: bars, now: now + 15 * 864e5, cfg, toss: B.fn });
  assert.equal(r3.st.live.block, null, '15일 뒤에도 안 막음');
  // 거래내역이 입금이면 배당으로 안 넣고 '기록 안 된 달러' 로
  const B2 = broker({ hold: { VOO: 240, SPXL: 320, TQQQ: 200, NVDL: 40 }, usd: 300 }); B2.tx = [{ type: 'DEPOSIT', cur: 'USD', amt: 300, net: 300, at: NOW - 3600e3 }];
  const q = await run(liveSt({ val: { 'vault.VOO': 24000, 'core.SPXL': 32000, 'core.TQQQ': 20000, 'swing.NVDL': 4000 } }), B2);
  assert.equal(Math.round(cashOf(q.st)), 0); assert.equal(q.st.live.extra, 300); assert.ok(q.notes.some(x => /이번 달 적립/.test(x)));
  assert.ok(B2.calls.some(([op, a]) => op === 'tx' && /^\d{4}-\d{2}-\d{2}$/.test(a.from)), '거래내역은 읽기만');
  assert.equal(LV.divCls([{ type: 'DIVIDEND', cur: 'USD', amt: 3.5, net: 2.98, at: NOW }], 2.98, NOW), 'div');
});

test('8 환전을 14일 넘게 안 해도: 토스 원화로 설명되면 안 막음 · 💱 환전 필요 알림은 하루 한 번 (장 밖에도)', async () => {
  for (const days of [1, 15, 40]) {
    const st = liveSt({ cash: { 'vault.VOO': 300, 'core.SPXL': 500, 'swing.NVDL': 200 }, val: { 'core.TQQQ': 5000 } });
    st.deps = [{ id: 'm1', usd: 1000, at: NOW - days * 864e5, src: 'manual' }];
    const B = broker({ hold: { TQQQ: 50 }, usd: 0, krw: 1.4e6 });
    const r = await run(st, B, Date.parse('2026-12-29T22:30:00Z'));
    assert.equal(r.st.live.block, null, `${days}일`); assert.deepEqual(r.urgent, []); assert.equal(r.st.live.fxNeed, 1000);
    assert.ok(r.notes.some(x => /^💱 환전 필요: \$1,000/.test(x)));
    const r2 = await run(r.st, B, Date.parse('2026-12-29T23:00:00Z'));
    assert.ok(!r2.notes.some(x => /^💱/.test(x)), '같은 날 한 번');
  }
  const st = liveSt({ cash: { 'vault.VOO': 1000 }, val: { 'core.TQQQ': 5000 } }); st.deps = [{ id: 'm1', usd: 1000, at: NOW - 40 * 864e5, src: 'manual' }];
  const r = await run(st, broker({ hold: { TQQQ: 50 }, usd: 0, krw: 0 }));
  assert.equal(r.st.live.mis, 1, '원화도 없으면 설명 안 됨 (한 번은 쉼)');
});

test('9 애매한 시도 뒤 401 → runner 가 \'확인 중\': 거절로 안 보고 기록 유지 · 다음 실행에 토스에서 찾아 체결', async () => {
  const st = liveSt({ cash: { 'core.SPXL': 1000 }, val: { 'core.TQQQ': 5000 }, pend: { 'core.SPXL': { act: 'buy', atD: '2026-12-29', why: 'core200' } } });
  const B = broker({ hold: { TQQQ: 50 }, usd: 1000 }); let first = true;
  B.hook = async (op, a) => { if (op === 'order' && first) { first = false; await B.fn0?.(); const f = B.hook; B.hook = null; await B.fn(op, a); B.hook = f; return { ok: false, code: 'checking', checking: true, hard: false, retry: true, why: '토스가 받았는지 확인 중 (401)' }; } };
  const r = await run(st, B);
  const o = r.st.live.orders['pt-261229-SPXL-B'];
  assert.equal(o.status, 'CHECKING'); assert.equal(r.st.pend['core.SPXL'].cid, 'pt-261229-SPXL-B'); assert.equal(r.st.pend['core.SPXL'].rej, undefined);
  assert.ok(!r.rep.some(x => /거절/.test(x))); assert.equal(r.st.live.day.n, 1); assert.deepEqual(r.urgent, []);
  B.hook = null;
  const r2 = await run(r.st, B, NOW + 120e3);
  assert.equal(r2.st.live.orders['pt-261229-SPXL-B'].status, 'FILLED'); assert.equal(r2.st.w.core.SPXL.qty, 9.97); assert.equal(B.orders.size, 1);
});

test('10 토스 확인은 한 번에 하나: 폰 \'토스 확인\' 과 실전 확인이 겹쳐도 runner 를 한 번만 부름', async () => {
  let n = 0; const tossRun = async op => { if (op === 'check') { n++; await new Promise(r => setTimeout(r, 20)); return { ok: true }; } return { ok: false }; };
  const R = M.makeStockMock({ io: memIO(), cfg: () => ({ stockLive: false }), writer: () => true, now: () => NOW, tossRun, setI: () => 0 });
  const [a, b] = await Promise.all([R.checkNow(), R.checkNow()]);
  assert.equal(n, 1); assert.equal(a.ok, true); assert.equal(b.ok, true);
  assert.match(read('server/toss.mjs'), /single-flight|한 번에 하나/);
});

test('11 잠깐 안 맞음: 두 번 연속일 때만 🚨 · 다음 실행에 맞으면 바로 풀림 · 일봉이 먼저 분할을 보여도 토스 기준 (늦어도 안 막음)', async () => {
  const st = liveSt({ val: { 'core.SPXL': 7000 } });
  const B = broker({ hold: { SPXL: 60 } });
  const r1 = await run(st, B); assert.deepEqual(r1.urgent, []); assert.equal(r1.st.live.mis, 1);
  B.hold.SPXL = 70; const r2 = await run(r1.st, B, NOW + 60e3); assert.equal(r2.st.live.mis, 0); assert.equal(r2.st.live.block, null);
  B.hold.SPXL = 60; const r3 = await run(r2.st, B, NOW + 120e3), r4 = await run(r3.st, B, NOW + 180e3);
  assert.match(r4.urgent[0], /장부 ≠ 토스/); assert.equal(r4.st.live.block.code, 'reconcile');
  B.hold.SPXL = 70; const r5 = await run(r4.st, B, NOW + 240e3);
  assert.equal(r5.st.live.block, null, '맞으면 바로 풀림 (다음 날·단추 안 기다림)'); assert.ok(r5.notes.some(x => /다시 시작/.test(x)));
  // 분할: 일봉이 먼저 2:1 → 토스는 아직 10주 → 장부 그대로 (안 막음) → 토스가 20주 되면 분할로 받음
  const t0 = Date.parse('2026-12-29T22:00:00Z'), pre = barsAll('2026-12-29', { SPXL: i => 100 + i * 0.4 });
  const base = M.v1Init({ barsBy: pre, now: t0, cfg: M.v1Cfg({}) });
  const T = { SPXL: 10 }, BB = broker({}); const f = BB.fn;
  BB.fn = async (op, a) => (op === 'snap' ? { ...(await f(op, a)), hold: [{ sym: 'SPXL', qty: T.SPXL, avg: 100, last: T.last || base.px.SPXL.c }], usd: 0, mkt: { ok: false } } : f(op, a));
  const cfg = { stockLive: true, stockLiveAdopt: 'a1' };
  let s = LV.liveAdopt(await BB.fn('snap'), base, t0, LV.liveCfg(cfg));
  const post = barsAll('2026-12-30', { SPXL: i => (100 + (i + 1) * 0.4) / 2 }); T.last = post.SPXL.at(-1).c;
  const t1 = Date.parse('2026-12-30T22:00:00Z');
  let q = await LV.liveRun({ st: s, barsBy: post, now: t1, cfg, toss: BB.fn });
  assert.equal(q.st.w.core.SPXL.qty, 10); assert.equal(q.st.live.mis, 0); assert.equal(q.st.live.block, null);
  T.SPXL = 20; q = await LV.liveRun({ st: q.st, barsBy: post, now: t1 + 864e5, cfg, toss: BB.fn });
  assert.equal(q.st.w.core.SPXL.qty, 20); assert.ok(q.notes.some(x => /분할 2:1/.test(x))); assert.equal(q.st.live.block, null);
});

test('12 서버가 주문 사이에 다시 켜져도: 계획은 조각마다 주문 전에 보내고 서버는 계획을 파일에 둠', async () => {
  const st = liveSt({ cash: { 'vault.VOO': 300, 'core.SPXL': 500 }, val: { 'core.TQQQ': 7000 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', why: 'vault' }, 'core.SPXL': { act: 'buy', atD: '2026-12-29', why: 'core200' } } });
  const B = broker({ hold: { TQQQ: 70 }, usd: 800 });
  await run(st, B);
  const ops = B.calls.map(([op]) => op), pi = ops.indexOf('plan'), oi = ops.indexOf('order');
  assert.ok(pi >= 0 && pi < oi); assert.equal(B.calls[pi][1].items.length, 2);
  assert.match(read('server/toss.mjs'), /plans/);
});

test('13 🔒 줄이기가 일부만 체결: 다음 날 남은 수량에 비율을 또 곱해 더 팔지 않음 (다음 판단이 지금 모습으로 새로)', () => {
  const st = led({}); st.w.core.TQQQ = { qty: 100, avgCost: 50, cash: 0 };
  st.pend = { 'core.TQQQ': { act: 'trim', frac: 0.2, atD: '2026-12-29', sigD: '2026-12-28', why: 'lock', buy: false } };
  let o = LV.liveOrders(st, '2026-12-29')[0]; assert.equal(o.qty, 20);
  st.pend['core.TQQQ'].cid = o.cid;
  LV.liveFill(st, { ...o, d: '2026-12-29' }, { status: 'CANCELED', filledQty: 10, avgPx: 100, filledUSD: 1000, comm: 0, tax: 0 }, NOW);
  assert.equal(st.pend['core.TQQQ'], undefined); assert.deepEqual(LV.liveOrders(st, '2026-12-30'), []);
  const rep = []; const s2 = led({}); s2.w.core.TQQQ = { qty: 100, avgCost: 50, cash: 0 }; s2.pend = { 'core.TQQQ': { act: 'sell', atD: '2026-12-29', why: 'core200', cid: 'pt-261229-TQQQ-S' } };
  LV.liveFill(s2, { k: 'core.TQQQ', sym: 'TQQQ', side: 'SELL', kind: 'sell', qty: 100, cid: 'pt-261229-TQQQ-S', d: '2026-12-29' }, { status: 'CANCELED', filledQty: 40, avgPx: 100, filledUSD: 4000 }, NOW, rep);
  assert.ok(rep.some(x => /일부만 체결 \(40\/100주/.test(x)), '남은 수량 알림');
});

test('14 🔒 줄이기 체결 뒤 같은 칸 매수는 남김 (모의와 같음 · 하루 늦지 않음)', () => {
  const st = led({}); st.w.core.TQQQ = { qty: 100, avgCost: 50, cash: 2000 };
  st.pend = { 'core.TQQQ': { act: 'trim', frac: 0.2, atD: '2026-12-29', sigD: '2026-12-28', why: 'lock', buy: true, cid: 'pt-261229-TQQQ-T' } };
  LV.liveFill(st, { k: 'core.TQQQ', sym: 'TQQQ', side: 'SELL', kind: 'trim', cid: 'pt-261229-TQQQ-T', d: '2026-12-29', why: 'lock' }, { status: 'FILLED', filledQty: 20, avgPx: 100, filledUSD: 2000, comm: 0, tax: 0 }, NOW);
  assert.deepEqual(st.pend['core.TQQQ'], { act: 'buy', atD: '2026-12-29', sigD: '2026-12-28', why: 'core200' });
  assert.deepEqual(LV.liveOrders(st, '2026-12-29').map(o => [o.sym, o.side, o.usd]), [['TQQQ', 'BUY', 2000]]);
});

test('15 장 달력은 미국 날짜를 붙여 물어봄 (서버 · 한국 자정 넘어도 정규장)', () => {
  const src = read('server/toss.mjs');
  assert.match(src, /date/); assert.match(src, /calD/);
});

test('16 실전이 죽어 있으면 \'정상 작동 ✅\' 아님 · 장 날 6시간 넘게 토스 확인 성공이 없으면 🚨 하루 한 번', async () => {
  const io = memIO(), tgs = []; let t = Date.parse('2026-12-29T14:00:00Z');
  const st = liveSt({ val: { 'core.TQQQ': 5000, 'vault.VOO': 3000 } }); st.live.okAt = t; st.live.since = t - 864e5; io.save('stockLive', st);
  const tossRun = async op => (op === 'check' ? { ok: false, why: '토스 허용 IP 에 서버 IP 가 없음' } : { ok: false, why: 'x' });
  const R = M.makeStockMock({ io, cfg: () => ({ stockMock: false, stockLive: true, stockSumAt: 'off' }), writer: () => true, tg: (x, k) => { tgs.push([k, x]); return true; }, tossRun, now: () => t, setI: () => 0 });
  for (let i = 0; i < 3 * 24 * 6; i++, t += 10 * 60e3) await R.step();
  const sick = tgs.filter(([k]) => /^stksick:/.test(k));
  assert.ok(sick.length >= 2 && sick.length <= 3, `${sick.length}`); assert.match(sick[0][1], /^🚨 🧠 아이: 실전 멈춤 의심 — 토스 확인 \d+시간째 못 함/);
  assert.ok(new Set(sick.map(([k]) => k)).size === sick.length, '하루 한 번');
  const lines = R.card(t).secs[0].lines; assert.ok(!lines.some(x => /정상 작동 ✅/.test(x))); assert.ok(lines.some(x => /^⚠ 🧠 아이: 토스 확인/.test(x)));
  assert.equal(LV.liveSick({ okAt: NOW - 3600e3, since: 0 }, NOW), '');
});

test('17 텔레그램 폭탄 없음: 같은 알림은 하루 한 번 (주문·체결 보고는 늘) · 줄인 수는 요약에', () => {
  let seen = null, sent = 0;
  for (let i = 0; i < 120; i++) { const g = LV.msgGate(seen, ['🤖 태민: SPXL 매수 $997 지금 못 냄 (토스 응답 없음 (시간 초과)) · 다음 확인 때 같은 번호로'], '2026-12-30'); seen = g.seen; sent += g.send.length; }
  assert.equal(sent, 1); assert.equal(seen.skip, 119);
  assert.equal(LV.msgGate(seen, ['같은 글'], '2026-12-31').send.length, 1, '다음 날 다시');
  const src = read('app/js/stockmock.js'); assert.match(src, /msgGate\(ldMsg\(\), r\.notes/); assert.match(src, /\.\.\.g\.send, \.\.\.r\.rep/);
  const st = liveSt({ val: { 'core.TQQQ': 5000 } });
  assert.match(M.stkSummary(st, NOW, { mode: '실전', skip: 119 }), /같은 알림 119건은 줄임/);
});

test('18 18시 요약: 💱 환전 필요 · 기록 안 된 달러 · 토스 조회 실패 · 실전 건강 줄', () => {
  const st = liveSt({ val: { 'core.SPXL': 4000, 'vault.VOO': 4000 } });
  Object.assign(st.live, { fxNeed: 1000, extra: 500, snapErr: '2026-12-29:토스 응답 없음', okAt: NOW - 3600e3, since: NOW - 864e5 });
  const s = M.stkSummary(st, NOW + 3600e3, { mode: '실전', tax: LV.taxAdd(null, [{ id: 'x', t: NOW, usd: 100 }], 1400) });
  for (const re of [/💱 환전 필요: \$1,000\.00/, /💵 기록 안 된 달러 \$500\.00/, /⚠ 토스 조회 실패: 토스 응답 없음/, /실전 건강: 토스 확인 성공 KST/, /📒 2026 실현손익 ≈ \+₩140,000/]) assert.match(s, re);
  assert.doesNotMatch(M.stkSummary(liveSt({}), NOW, { mode: '모의' }), /실전 건강/);
});

test('19 서버가 꺼져 폰이 대신 보내는 요약: 이 폰 음소거와 따로 보냄 · 보낸 뒤에만 기록', async () => {
  const mk = late => { const io = memIO(); io.save('stockMock', liveSt({ val: { 'core.TQQQ': 5000 } })); const sent = [];
    const R = M.makeStockMock({ io, cfg: () => ({ stockMock: true, stockSumAt: '18:00' }), writer: () => false, lateOk: () => true, tg: () => false, tgLate: (x, k) => { sent.push(k); return late; }, now: () => Date.parse('2026-12-29T09:30:00Z'), setI: () => 0 });
    return { io, R, sent }; };
  const a = mk(true); await a.R.step(); assert.deepEqual(a.sent, ['stksum:2026-12-29']); assert.equal(a.io.m.get('stockSumD'), '2026-12-29');
  const b = mk(false); await b.R.step(); assert.equal(b.sent.length, 1); assert.equal(b.io.m.has('stockSumD'), false, '못 보냈으면 기록 안 함 (다음에 다시)');
  assert.match(read('app/js/main.js'), /tgLate: \(t, key\) => \{ const m = tgMuted\(\); try \{ tgMute\(false\); return tgSend\(t, key\); \} finally \{ tgMute\(m\); \} \}/);
});

test('20 📒 연간 실현손익 (원화 어림 · 양도세 250만원 공제 · 22%) · 장부 맞추기로 안 지워지는 따로 칸', async () => {
  const st = liveSt({ val: { 'core.SPXL': 10000 }, pend: { 'core.SPXL': { act: 'sell', atD: '2026-12-29', why: 'core200' } } });
  st.w.core.SPXL.avgCost = 50;
  const B = broker({ hold: { SPXL: 100 } });
  const r0 = await run(st, B), r = await run(r0.st, B, NOW + 120e3);
  assert.equal(r.real.length, 1); assert.equal(r.real[0].usd, 5000); assert.equal(r.fx, 1400);
  const T = LV.taxAdd(LV.taxAdd(null, r.real, r.fx), r.real, r.fx); assert.equal(T.years[2026].krw, 7e6, '같은 체결 두 번 안 셈');
  assert.match(LV.taxLine(T, NOW), /📒 2026 실현손익 ≈ \+₩7,000,000 .* 공제 250만원 넘음 → 양도세 ≈ ₩990,000 \(22%/);
  assert.match(LV.taxLine(null, NOW), /아직 없음/);
  // live0 이 따로 칸(stockLiveTax)에 저장 · 장부 맞추기 때 사본도 옮김
  const src = read('app/js/stockmock.js'); assert.match(src, /io\.save\(TAX_KEY, tx\)/); assert.match(src, /stL\.taxCopy = tx0/);
});

test('카드: 실전이면 폰에 서버 실전 장부 숫자 (🔴 실전 장부 (토스)) · \'모의만 · 실제 주문 없음\' 안 보임', () => {
  const stL = liveSt({ cash: { 'vault.VOO': 300 }, val: { 'core.SPXL': 7000, 'vault.VOO': 3000 } }); stL.live.okAt = NOW;
  const sv = CTL.slIn({ on: true, isLive: true, okAt: NOW, led: M.liveLed(stL, NOW), tax: { y: 2026, usd: 100, krw: 140000, n: 1 }, lastOrders: [], check: { ok: true, at: NOW } });
  assert.equal(sv.led.hold.length, 2); assert.ok(!JSON.stringify(sv).match(/cid|token/));
  const io = memIO(); io.save('stockMock', (() => { const b = led({ val: { 'core.SPXL': 100 } }); b.lastD = '2026-12-28'; return b; })());
  const R = M.makeStockMock({ io, cfg: () => ({ stockMock: true }), writer: () => false, now: () => NOW, setI: () => 0 });
  const cd = R.card(NOW, { srv: sv, raw: { stockLive: true } });
  const sec = cd.secs.find(x => x.h === '🔴 실전 장부 (토스)'); assert.ok(sec, cd.secs.map(x => x.h).join('|'));
  assert.ok(sec.lines.some(x => /SPXL 70주 \$7,000/.test(x))); assert.ok(sec.lines.some(x => /^합계 \$10,300/.test(x)));
  assert.ok(!cd.secs.some(x => /^💼 지갑|^📍 보유/.test(x.h)));
  assert.equal(cd.note, M.STK_LIVE_NOTE);
  const html = SEATS.stkSheetHtml(SEATS.STK_STAFF?.[0]?.id || 'taemin', NOW, undefined, true, cd);
  assert.ok(html.length > 100); assert.ok(!html.includes('모의만 · 실제 주문 없음')); assert.ok(html.includes('🔴 실전: 토스에 실제 주문'));
  assert.ok(cd.secs[0].lines.some(x => /📒 2026 실현손익/.test(x)));
  const md = R.card(NOW, { srv: CTL.slIn({ on: false, isLive: false }), raw: {} }); assert.ok(!md.note);
});

// ── 검토(적대적 리뷰) 에서 찾은 것 ──
test('검토 16: 서버가 몇 시간 꺼졌다 켜진 첫 확인 (토스는 정상) → 가짜 🚨 실전 멈춤 의심 안 보냄', async () => {
  const io = memIO(), tgs = []; const t = Date.parse('2026-12-29T15:00:00Z'); // 장 날 · 마지막 성공 17시간 전
  const st = liveSt({ val: { 'core.TQQQ': 5000, 'vault.VOO': 3000 } }); st.live.okAt = t - 17 * 3600e3; st.live.since = t - 5 * 864e5; io.save('stockLive', st);
  const B = broker({ hold: { TQQQ: 50, VOO: 30 } }); const f = B.fn;
  const tossRun = async (op, a) => (op === 'check' ? { ok: true } : f(op, a));
  const ts = [3, 2, 1].map(k => Date.parse('2026-12-29T21:00:00Z') / 1000 - k * 86400), q = ts.map(() => 100);
  const yj = { chart: { result: [{ timestamp: ts, indicators: { quote: [{ open: q, high: q, low: q, close: q, volume: q }], adjclose: [{ adjclose: q }] } }] } };
  const fetchImpl = async url => (/\/yahoo\/chart\//.test(url) ? { ok: true, status: 200, json: async () => yj } : { ok: false, status: 404, json: async () => ({}) });
  const R = M.makeStockMock({ io, cfg: () => ({ stockMock: false, stockLive: true, stockSumAt: 'off' }), writer: () => true, base: () => 'https://x', relayKey: () => 'k', fetchImpl, tg: (x, k) => { tgs.push([k, x]); return true; }, tossRun, now: () => t, setI: () => 0 });
  await R.step();
  assert.equal(R.liveInfo().err, '', R.liveInfo().err);
  assert.equal(tgs.filter(([k]) => /^stksick:/.test(k)).length, 0, JSON.stringify(tgs.map(x => x[0])));
  assert.ok(io.load('stockLive').live.okAt >= t);
});
test('검토 16: 토스 확인 ✗ 이면 6시간 전이라도 카드·요약이 \'정상 작동 ✅\' 아님 · 시각 없는 예전 장부도 시계 시작', async () => {
  const io = memIO(), tgs = []; let t = Date.parse('2026-12-29T14:00:00Z');
  const st = liveSt({ val: { 'core.TQQQ': 5000 } }); io.save('stockLive', st); // okAt·since 없음 (예전 장부)
  const tossRun = async op => (op === 'check' ? { ok: false, why: '토스 허용 IP 에 서버 IP 가 없음' } : { ok: false, why: 'x' });
  const R = M.makeStockMock({ io, cfg: () => ({ stockMock: false, stockLive: true, stockSumAt: 'off' }), writer: () => true, tg: (x, k) => { tgs.push([k, x]); return true; }, tossRun, now: () => t, setI: () => 0 });
  await R.step();
  const lines = R.card(t).secs[0].lines; assert.ok(!lines.some(x => /정상 작동 ✅/.test(x)), lines.join('\n')); assert.ok(lines.some(x => /토스 확인 안 됨/.test(x)));
  assert.ok(io.load('stockLive').live.since === t, '시계 시작');
  for (let i = 0; i < 48; i++) { t += 10 * 60e3; await R.step(); }
  assert.equal(tgs.filter(([k]) => /^stksick:/.test(k)).length, 1, '8시간 뒤 🚨 한 번');
});
test('검토 1: \'토스에 없음\' 으로 닫은 주문인데 토스에 이 앱이 모르는 열린 주문이 같은 종목에 있으면 다시 내지 않음 (서버 기록 잃음 → 두 번 주문 방지)', async () => {
  const mkSt = () => { const st = liveSt({ cash: { 'core.SPXL': 1000 }, pend: { 'core.SPXL': { act: 'buy', atD: '2026-12-29', sigD: '2026-12-28', why: 'core200', cid: 'pt-261229-SPXL-B' } } });
    st.live.orders['pt-261229-SPXL-B'] = { cid: 'pt-261229-SPXL-B', k: 'core.SPXL', sym: 'SPXL', side: 'BUY', kind: 'buy', d: '2026-12-29', usd: 1000, at: NOW - 20 * 60e3, status: 'SENDING', notional: 1000 };
    st.live.day = { d: '2026-12-29', n: 1, sum: 1000 }; return st; };
  const st = mkSt();
  const B = broker({ usd: 1000 }); const f = B.fn;
  B.hook = async op => (op === 'snap' ? { ok: true, hold: [], usd: 1000, krw: 0, fx: 1400, open: [{ own: false, sym: 'SPXL', side: 'BUY', status: 'PENDING' }], openOk: true, mkt: { ok: true }, n: 0 } : undefined);
  const r = await LV.liveRun({ st, now: NOW, cfg: { stockLive: true }, toss: B.fn });
  assert.equal(B.calls.filter(c => c[0] === 'order').length, 0, '다시 안 냄');
  assert.ok(r.notes.some(x => /모르는 열린 주문/.test(x)), r.notes.join('\n'));
  // 열린 주문이 없으면 (진짜 안 들어감) 같은 번호로 다시 냄
  const st2 = mkSt();
  const B2 = broker({ usd: 1000 }); const r2 = await LV.liveRun({ st: st2, now: NOW, cfg: { stockLive: true }, toss: B2.fn });
  assert.equal(B2.calls.filter(c => c[0] === 'order').length, 1, JSON.stringify([r2.notes, r2.rep, r2.st.live.block, r2.st.pend])); void f;
});

// 🔧 v228.266 수수료 · 자투리
const feeB = (o, c) => { const B = broker(o), f0 = B.fn; B.fn = async (op, a) => { const r = await f0(op, a); if (op === 'order' && r.ok && !r.again) B.usd -= B.orders.get(a.cid).fu * c; if (op === 'get' && r.ok) r.comm = B.orders.get(a.cid).fu * c; return r; }; return B; };
test('🔧 266 수수료가 주문 금액 위에 붙어도 장부 현금 = 토스 · 멈춤·환전 알림 없음', async () => {
  let st = liveSt({ cash: { 'vault.VOO': 1400, 'core.SPXL': 1000, 'swing.NVDL': 30 }, pend: { 'vault.VOO': { act: 'buy', atD: '2026-12-29', sigD: '2026-12-28' }, 'core.SPXL': { act: 'buy', atD: '2026-12-29', sigD: '2026-12-28' } } });
  const B = feeB({ usd: 2430 }, 0.001), txt = [];
  for (let i = 0; i < 4; i++) { const r = await run(st, B, NOW + i * 1800e3); st = r.st; txt.push(...r.notes, ...r.urgent); }
  assert.equal(B.orders.size, 2); assert.ok(Math.abs(cashOf(st) - B.usd) < 0.02, `${cashOf(st)} / ${B.usd}`);
  assert.equal(st.live.block, null); assert.ok(!txt.some(t => /환전 필요|장부 ≠/.test(t)), txt.join('\n'));
  for (const [w, s] of M.V1.keys) assert.ok(st.w[w][s].cash >= 0);
});
test('🔧 266 장부가 정말 크게 다르면 예전처럼 멈춤', async () => {
  let st = liveSt({ cash: { 'vault.VOO': 500 } }); const B = broker({ usd: 400 });
  for (let i = 0; i < 2; i++) st = (await run(st, B, NOW + i * 1800e3)).st;
  assert.equal(st.live.block?.code, 'reconcile');
});
test('🔧 266 다 판 뒤 토스에 남은 0.000001주는 장부에 안 넣음 · 진짜 보유는 그대로', async () => {
  let st = liveSt({ cash: { 'vault.VOO': 0 } }); const B = broker({ hold: { TQQQ: 0.000001 } });
  st = (await run(st, B)).st; assert.equal(st.w.core.TQQQ.qty, 0);
  st.w.core.TQQQ = { cash: 0, qty: 0.000001, avgCost: 80, t0: 1 }; st = (await run(st, B, NOW + 1800e3)).st; 
  assert.ok(st.live.block === null); assert.equal(st.w.core.TQQQ.qty, 0, '이미 들어와 있던 자투리도 정리');
  B.hold.TQQQ = 2.000001; st.w.core.TQQQ = { cash: 0, qty: 2, avgCost: 80, t0: 1 }; st = (await run(st, B, NOW + 3600e3)).st; assert.ok(Math.abs(st.w.core.TQQQ.qty - 2.000001) < 1e-8);
});
