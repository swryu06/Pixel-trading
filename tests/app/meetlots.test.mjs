// 🤝 v228.32 회의 중 같은 코인도 코드 매수 · 회의 승인은 한 코인 한도 안 따로 '회의 몫' · 몫마다 따로 매도
//  대표님: "회의중 같은 코인이어서 매수 하게는 못해?" → 2 + A
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const CB = await import('../../app/js/codebuy.js');
const L = await import('../../app/js/lots.js');
const J = await import('../../app/js/journal.js');
const { entryBlock, openSlots } = await import('../../app/js/risk.js');
const { EXIT_LABEL } = await import('../../app/js/engine-rules.js');
const SH = await import('../../app/js/srvhost.js');
const { lotsByCoin } = await import('../../app/js/sos.js');
const { toPos } = await import('../../app/js/viewer.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const M = 'KRW-XRP';
function engine(o = {}) {
  const said = [], buys = [], sells = [], blocks = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, maxPositionPct: 10, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.equity = () => 1e6;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = (ph, m, skip, same) => { blocks.push({ m, skip: skip?.id || null, same }); return ''; };
  e.broker = {
    cashKRW: async () => 1e6, leftover: () => e.st.orderIntents || [],
    buy: async (st, m, krw, px, x) => { buys.push({ m, krw, posId: x?.posId, via: x?.via }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; },
    sell: async (st, p, pr, why) => { sells.push({ id: p.id, qty: p.qty, why }); return { proceeds: p.qty * pr * 0.9996, avg: pr, fee: p.qty * pr * 0.0004, qty: p.qty }; },
  };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.sspPlanBuy = () => null; e.makerPre = () => null; e.cashFit = async () => '';
  return { e, said, buys, sells, blocks };
}
const pend = (o = {}) => ({ id: 'meet' + Math.random().toString(36).slice(2, 8), market: M, name: '리플', price: 1000, krw: 80000, stopPct: 1, targetPct: 2, scalp: true, via: 'meet', status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }], ...o });
const lot = o => ({ id: 'c' + Math.random().toString(36).slice(2, 8), market: M, name: '리플', qty: 30, entry: 1000, cost: 30000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true, auto: true, via: 'desk', dk: { s: 1 }, ...o });

// ── 1. 코드 길은 회의 중·같은 코인 결재 대기에도 삼 ─────────────────────────────
const fakeEng = (o = {}) => ({ cfg: { mode: 'dry' }, st: { kill: false, day: {}, positions: [], pending: null }, autoOn: false, scalpAuto: true, busy: false, ph: () => ({ phase: 'trade' }), block: () => '', deskNo: () => '', huntNo: () => '', sqzhNo: () => '', ...o });
const no = (e, m, via) => CB.methods.codeNo.call(e, m, Date.now(), via);
test('1 코드 길(🎯🔥🗜🟢⏳)은 회의가 같은 코인을 토론·결재 대기 중이어도 삼 · 🔁·🆕 는 예전처럼', () => {
  for (const via of CB.CODE_LANES) {
    assert.equal(no(fakeEng({ busy: true, st: { kill: false, day: {}, positions: [], pending: { market: M } } }), M, via), '', via);
    // 같은 코인 주문 충돌은 그대로 막음
    assert.match(no(fakeEng({ buyN: 1, st: { kill: false, day: {}, positions: [], pending: { market: M } } }), M, via), /매수 주문이 도는 중/);
    assert.match(no(fakeEng({ apM: { m: M, at: Date.now() } }), M, via), /회의가 방금 이 코인/);
    assert.match(no(fakeEng({ codeIn: 'KRW-Z' }), M, via), /다른 코드 매수 중/);
    assert.match(no(fakeEng({ fastIn: M }), M, via), /다른 빠른 매수 중/);
    // 9 같은 코인 두 번째 코드 길(코드 몫은 코인마다 하나) · 회의 몫이 먼저 있어도 코드는 안 삼
    assert.match(no(fakeEng({ st: { kill: false, day: {}, positions: [lot({ via: 'hunt' })], pending: null } }), M, via), /이미 보유/);
    assert.match(no(fakeEng({ st: { kill: false, day: {}, positions: [lot({ via: 'meet', dk: undefined })], pending: null } }), M, via), /이미 보유/);
  }
  for (const via of [null, 'reentry', 'newlist']) assert.match(no(fakeEng({ st: { kill: false, day: {}, positions: [], pending: { market: M } } }), M, via), /결재·매수 대기 중/, String(via));
  const src = read('app/js/codebuy.js');
  assert.match(src, /\(this\.st\.pending\?\.market === o\.m && !codeLane\(o\.via\)\)/, '주문 직전 확인도 같은 코인 결재 대기는 코드 길만 통과');
  assert.match(src, /this\.buyN > 1 \|\| this\.fastIn \|\| this\.clIn \|\| \(this\.apM\?\.m === o\.m/, '주문 잠금은 그대로');
});

test('1 실제 codeBuy: 같은 코인 결재 카드가 떠 있어도 🎯 데스크가 삼 (주문 1번)', async () => {
  const { e, buys } = engine();
  e.st.pending = pend(); e.deskNo = () => ''; e.busy = true;
  const r = await e.codeBuy({ m: M, name: '리플', px: 1000, stopPct: 0.8, targetPct: 1.2, via: 'desk', sizeK: 0.5, extra: { dk: { s: 1 } } });
  assert.ok(r.pos, JSON.stringify(r)); assert.equal(buys.length, 1); assert.equal(e.st.positions[0].via, 'desk');
  assert.ok(e.st.pending, '회의 결재 카드는 그대로 (회의는 계속)');
});

// ── 2·3. 회의 승인 = 한도 안 따로 회의 몫 ─────────────────────────────────────
test('2 회의 승인: 코드 몫이 있으면 따로 회의 몫 · 크기 = 한 코인 한도 − 코드 몫 · 오늘 매수 +1 · block 은 코드 몫을 뺌', async () => {
  const { e, buys, blocks, said } = engine();
  const c = lot({ cost: 30000, qty: 30 }); e.st.positions = [c];
  assert.equal(e.lotCap(), 100000); assert.equal(e.lotRoom(c), 70000);
  e.st.pending = pend({ krw: 80000 }); await e.approve('승인');
  assert.equal(buys.length, 1, said.join('\n')); assert.equal(buys[0].krw, 70000, '코드 30,000 + 회의 70,000 = 한도 100,000');
  assert.equal(e.st.positions.length, 2, '따로 두 몫 (코드 몫에 안 얹음)');
  const m = e.st.positions.find(p => p.id !== c.id);
  assert.equal(m.via, 'meet'); assert.equal(m.lotOf, c.id); assert.equal(c.cost, 30000, '코드 몫은 그대로'); assert.equal(c.qty, 30);
  assert.equal(buys[0].posId, m.id); assert.equal(e.st.day.trades, 1, '회의 몫도 오늘 매수 1번');
  assert.deepEqual(blocks.at(-1), { m: M, skip: c.id, same: false });
  assert.ok(said.some(t => /회의 몫은 70,000원만/.test(t)), said.join('\n'));
  // 둘 다 있으면 더 안 삼
  e.st.pending = pend(); await e.approve('승인'); assert.equal(buys.length, 1); assert.ok(said.some(t => /코드 몫·회의 몫이 이미 다 있어/.test(t)));
  assert.equal(e.heldOf(M)?.id, m.id, 'heldOf 는 회의 몫만 (코드 몫은 ➕ 대상 아님)');
});

test('2 한도 안이면 회의 크기 그대로 · ✂ 코드 몫 나머지 반은 미리 뺌 · 결재 대기 중 코드가 사도 승인 때 다시 셈', async () => {
  const a = engine(); a.e.st.positions = [lot({ cost: 20000 })]; a.e.st.pending = pend({ krw: 50000 }); await a.e.approve('승인');
  assert.equal(a.buys[0].krw, 50000);
  const b = engine(); const c = lot({ cost: 20000, ssp: { live: 1, st: 'wait', rest: 20000 } }); b.e.st.positions = [c];
  assert.equal(b.e.lotUsed(c), 40000); b.e.st.pending = pend({ krw: 80000, split: { rest: 10000, afterMin: 10 } }); await b.e.approve('승인');
  assert.equal(b.buys[0].krw, 60000); assert.equal(b.e.st.positions.find(p => p.id !== c.id).split, undefined, '✂ 70·30 나눠 사기 대신 한 번에');
  // 결재 카드가 먼저 떴고 그 사이 코드가 샀음 (pending 에 lot 표시 없음) → 승인 때 지금 코드 몫으로 셈
  const d = engine(); d.e.st.pending = pend({ krw: 80000 }); d.e.deskNo = () => '';
  const r = await d.e.codeBuy({ m: M, name: '리플', px: 1000, stopPct: 0.8, targetPct: 1.2, via: 'desk', maxKRW: 45000, sizeK: 1, extra: { dk: { s: 1 } } });
  assert.ok(r.pos, JSON.stringify(r)); assert.equal(d.e.st.pending.lot, undefined);
  const used = d.e.lotUsed(d.e.codeLotOf(M)); assert.ok(used > 0 && used <= 45000, String(used));
  await d.e.approve('승인'); assert.equal(d.buys.length, 2); assert.equal(d.buys.at(-1).krw, Math.min(80000, 100000 - used)); assert.equal(d.e.st.positions.length, 2);
});

test('3 남은 자리가 5,000원 아래면 회의 몫 안 삼 · 오늘 매수 횟수 안 셈 · 이유를 말함', async () => {
  const { e, buys, said } = engine();
  e.st.positions = [lot({ cost: 96000, qty: 96 })]; e.st.pending = pend(); await e.approve('승인');
  assert.equal(buys.length, 0); assert.equal(e.st.day.trades, 0); assert.equal(e.st.positions.length, 1);
  assert.ok(said.some(t => /한 코인 한도 100,000원까지 남은 게 4,000원.*회의 몫은 안 삽니다/.test(t)), said.join('\n'));
  // propose 크기 맞추기도 같은 셈
  const sz = { krw: 80000, stopPct: 1 };
  assert.equal(e.lotCapSz(sz, e.st.positions[0], '리플'), 'block');
  e.st.positions[0].cost = 30000; assert.equal(e.lotCapSz(sz, e.st.positions[0], '리플'), ''); assert.equal(sz.krw, 70000);
  const src = read('app/js/engine.js');
  assert.match(src, /if \(lotOf && !sz\.reject\) \{ const w = this\.lotCapSz\(sz, lotOf, res\.name\); if \(w\) return w; \}/);
  assert.match(src, /if \(scoutPos && this\.codeLotOf\(res\.market\)\) \{/, '회의 몫 ➕ 는 코드 몫이 있으면 안 함');
  assert.match(src, /this\.st\.pending\.humanQA\[0\]\.q \+= ' · 🤝 회의 몫/);
});

// ── 4·5·6. 매도: 몫마다 · 찌꺼기는 같이 · 급한 정리는 둘 다 ──────────────────────
const two = (o = {}) => {
  const r = engine(o);
  const c = lot({ id: 'code1', qty: 30, cost: 30000 }), m = lot({ id: 'meet1', via: 'meet', dk: undefined, qty: 70, cost: 70000, stop: 985, initStop: 985 });
  r.e.st.positions = [c, m]; r.c = c; r.m = m; return r;
};
test('4 회의 몫 손절은 회의 몫 양만 팖 · 코드 몫은 그대로 (자기 규칙)', async () => {
  const { e, sells, c, m } = two();
  await e.close(m, 'stop', 984);
  assert.deepEqual(sells, [{ id: 'meet1', qty: 70, why: 'stop' }]);
  assert.deepEqual(e.st.positions.map(p => p.id), ['code1']); assert.equal(c.qty, 30);
  await e.close(c, 'scalpmax', 1001); // 코드 몫은 제 규칙(30분)으로
  assert.deepEqual(sells.at(-1), { id: 'code1', qty: 30, why: 'scalpmax' }); assert.equal(e.st.positions.length, 0);
});

test('5 찌꺼기: 남는 몫이 6,000원 아래면 한 주문으로 같이 · 일지는 몫마다 (via 따로 · 다른 몫은 lotmerge)', async () => {
  J.clearTrades?.();
  const { e, sells, said, c } = two();
  c.qty = 5.5; c.cost = 5500; // 코드 몫 5,500원 → 혼자 못 팖
  const n0 = J.trades().length;
  await e.close(e.st.positions[1], 'stop', 1000);
  assert.equal(sells.length, 1, '주문은 1번'); assert.equal(sells[0].qty, 75.5); assert.equal(sells[0].id, 'meet1');
  assert.equal(e.st.positions.length, 0);
  const ts = J.trades().slice(n0);
  assert.equal(ts.length, 2);
  const tm = ts.find(t => t.pid === 'meet1'), tc = ts.find(t => t.pid === 'code1');
  assert.equal(tm.via, 'meet'); assert.equal(tm.why, 'stop'); assert.equal(tc.via, 'desk'); assert.equal(tc.why, 'lotmerge');
  assert.ok(Math.abs(tc.exit - 1000) < 1e-6 && Math.abs(tm.exit - 1000) < 1e-6);
  assert.ok(said.some(t => /회의 몫·유진 몫을 한 주문으로 같이 팔았어요/.test(t)));
  assert.equal(EXIT_LABEL.lotmerge, '🤝 같은 코인 몫과 같이 정리');
  // 🤝 v228.225 이 몫이 작아도 큰 몫은 안 팖: 5,050원 이상이면 혼자
  const b = two(); b.m.qty = 5; b.m.cost = 5000;
  await b.e.close(b.m, 'target', 1010); assert.deepEqual(b.sells.map(x => [x.id, x.qty]), [['meet1', 5]]); assert.deepEqual(b.e.st.positions.map(p => p.id), ['code1']);
});

test('5 가상: 같이 판 돈은 현금에 한 번만 (몫마다 나눠 기록)', async () => {
  const { e, c, m } = two({ cfg: { mode: 'dry' } });
  c.mode = m.mode = 'dry'; c.qty = 5; c.cost = 5000; e.st.cash = 0;
  const B = (await import('../../app/js/broker.js')).Broker; e.broker = new B({ ticker: async () => [] }, e.cfg, { state: () => e.st, save: () => {} });
  const r0 = e.st.day.realized;
  await e.close(m, 'stop', 1000);
  const gross = 75 * 1000 * (1 - e.cfg.slippagePct / 100);
  assert.ok(Math.abs(e.st.cash - gross * (1 - e.cfg.feePct / 100)) < 1e-6, String(e.st.cash));
  assert.equal(e.st.positions.length, 0);
  assert.ok(Math.abs((e.st.day.realized - r0) - (e.st.cash - 75000)) < 1, '손익 합 = 판 돈 − 산 돈');
});

test('6 급한 정리(유의·업비트·반납·수동·오토 종료·서버 끄기)는 두 몫을 한 주문으로', async () => {
  for (const why of ['warning', 'upwarning', 'cutoff', 'manual', 'autoend', 'srvoff']) {
    const { e, sells, m } = two();
    await e.close(m, why, 1000);
    assert.equal(sells.length, 1, why); assert.equal(sells[0].qty, 100, why); assert.equal(e.st.positions.length, 0, why);
  }
  // sellAll · 지금 매도(sellNow) · 유의 점검처럼 몫마다 불러도 주문은 1번
  const a = two(); await a.e.sellAll('autoend'); assert.equal(a.sells.length, 1); assert.equal(a.e.st.positions.length, 0);
  const b = two(); await b.e.sellNow('code1'); assert.equal(b.sells.length, 1); assert.equal(b.sells[0].qty, 100); assert.equal(b.e.st.positions.length, 0);
  // 🆘 장부 맞추기(sos)는 몫마다 (주문 안 냄)
  assert.ok(read('app/js/lots.js').includes("why === 'sos'"));
});

test('7 같은 코인 주문 겹침 없음: 다른 몫이 파는 중이면 기다림 · 사는 중이면 작은 몫은 다시 · 결과 모르는 매도 몫은 안 섞음', async () => {
  const { e, sells, c, m } = two();
  let release; e.broker.sell = async (st, p, pr, why) => { sells.push({ id: p.id, qty: p.qty, why }); if (p.id === 'code1') await new Promise(r => { release = r; }); return { proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }; };
  const p1 = e.close(c, 'stop', 1000); // 코드 몫 혼자 (둘 다 6,000원↑)
  await new Promise(r => setTimeout(r, 10));
  const p2 = e.close(m, 'manual', 1000); // 수동 = 둘 다 → 코드 몫 매도가 끝날 때까지 기다림
  await new Promise(r => setTimeout(r, 150));
  assert.equal(sells.length, 1, '한 번에 매도 주문 하나'); release(); await p1; await p2;
  assert.deepEqual(sells.map(s => [s.id, s.qty]), [['code1', 30], ['meet1', 70]]);
  // 다른 몫이 더 사는 중: 이 몫이 크면 이 몫만 · 작으면 다시
  const b = two(); b.c.adding = true; await b.e.close(b.m, 'manual', 1000); assert.deepEqual(b.sells.map(s => s.id), ['meet1']); assert.equal(b.e.st.positions.length, 1);
  const d = two(); d.c.adding = true; d.m.qty = 5; d.m.cost = 5000; await d.e.close(d.m, 'stop', 1000);
  assert.equal(d.sells.length, 0); assert.equal(d.m.sellAgain.why, 'stop');
  // 결과 모르는 매도 기록이 남은 몫은 같이 안 팖
  const g = two(); g.e.st.orderIntents = [{ side: 'ask', market: M, posId: 'code1', qty: 30 }]; g.c.qty = 5; g.c.cost = 5000;
  await g.e.close(g.m, 'stop', 1000); assert.deepEqual(g.sells.map(s => [s.id, s.qty]), [['meet1', 70]]);
  const h = two(); h.e.st.orderIntents = [{ side: 'ask', market: M, posId: 'meet1', qty: 70 }]; h.c.qty = 5; h.c.cost = 5000;
  await h.e.close(h.m, 'stop', 1000); assert.deepEqual(h.sells.map(s => [s.id, s.qty]), [['meet1', 70]], '이 몫의 결과 모르는 매도부터 맞춤 (같이 안 섞음)');
});

test('8 성적 따로: 몫마다 일지 줄 · 데스크 길 성적엔 데스크 거래만', async () => {
  const { e, c, m } = two();
  const n0 = J.trades().length;
  await e.close(m, 'target', 1020); await e.close(c, 'target', 1020);
  const ts = J.trades().slice(n0);
  assert.deepEqual(ts.map(t => t.via).sort(), ['desk', 'meet']);
  assert.equal(ts.filter(t => t.via === 'desk').length, 1, '유진 성적은 코드 몫만');
  assert.equal(ts.filter(t => t.via === 'desk')[0].pid, 'code1');
});

// ── 보유 수 · 화면 · 서버 ─────────────────────────────────────────────────────
test('보유 수는 코인 수 (두 몫 = 한 자리)', () => {
  const ps = [lot({ id: 'a' }), lot({ id: 'b', via: 'meet' }), lot({ id: 'c', market: 'KRW-B' })];
  assert.equal(openSlots(ps), 2);
  const st = { kill: false, day: { trades: 0, realized: 0 }, positions: ps };
  assert.equal(entryBlock({ ph: { phase: 'trade' }, st, cfg: { maxOpen: 3, maxTradesPerDay: 9, dailyLossPct: 3 }, equity: 1e6, market: 'KRW-C' }), '');
  assert.match(entryBlock({ ph: { phase: 'trade' }, st, cfg: { maxOpen: 2, maxTradesPerDay: 9, dailyLossPct: 3 }, equity: 1e6, market: 'KRW-C' }), /동시 보유 2개/);
  assert.equal(L.isCodeLot(lot({})), true); assert.equal(L.isCodeLot(lot({ via: 'meet' })), false); assert.equal(L.isCodeLot(lot({ mode: 'hand' })), false);
});

test('서버·폰: 같은 코인 두 몫은 줄 id 따로 · 🆘 는 코인 하나로 합친 양', () => {
  const ps = [lot({ id: 'code1' }), lot({ id: 'meet1', via: 'meet', qty: 70, entry: 1010 })];
  const P = ps.map((p, _, a) => SH.posOf(p, [], a));
  assert.equal(P[0].i, 'code1'); assert.equal(P[0].l, 'c'); assert.equal(P[1].l, 'm');
  assert.equal(SH.posOf(ps[0], []).i, undefined, '한 몫이면 예전 그대로');
  const ids = P.map(p => toPos(p).id); assert.equal(new Set(ids).size, 2); assert.ok(ids.every(x => x.startsWith('srv:KRW-XRP')));
  const agg = lotsByCoin(P);
  assert.equal(agg.length, 1); assert.equal(agg[0].q, 100); assert.ok(Math.abs(agg[0].e - 1007) < 1e-9); assert.equal(agg[0].lots, 2); assert.equal(agg[0].i, undefined);
  assert.match(read('app/js/viewer.js'), /slice\(4\)\.split\('\|'\)\[0\]/);
  assert.match(read('app/js/main.js'), /지금 매도 \(두 몫\)/);
});

test('서버 끄기(offSell): 두 몫이 각각 5,000원 아래여도 합이 넘으면 팖 (먼지로 안 지움)', async () => {
  const { e, sells } = two({ cfg: { mode: 'dry' } });
  for (const p of e.st.positions) { p.mode = 'dry'; p.qty = 3; p.cost = 3000; }
  e.prices[M] = 1000;
  const r = await SH.offSell(e, { id: 'code1' });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.sold, true); assert.equal(sells.length, 1); assert.equal(sells[0].qty, 6);
  assert.equal(e.st.positions.length, 0);
  assert.deepEqual(await SH.offSell(e, { id: 'meet1' }), { ok: true, gone: true });
});

test('폰 🆘 맞추기(extsell): 판 양을 몫 비율로 나눠 몫마다 장부를 닫음', async () => {
  const { e, sells } = two({ cfg: { mode: 'dry' } });
  e.prices[M] = 1000; const n0 = J.trades().length;
  const r = await SH.extsellBook(e, e.st.positions[0], {});
  assert.equal(r.ok, true); assert.equal(sells.length, 0, '주문 안 냄'); assert.equal(e.st.positions.length, 0);
  const ts = J.trades().slice(n0); assert.equal(ts.length, 2);
});

test('제 계획대로 더 사기(✂·🐘)는 같은 코인 다른 몫 때문에 안 막힘 · 회의 ➕ 는 합친 한도에 자리가 있을 때만 (🤝 v228.225)', async () => {
  const { e, c, m } = two();
  assert.equal(e.lotSib(m, c), true); assert.equal(e.lotSib(c, c), false); assert.equal(e.lotSib(lot({ market: 'KRW-B' }), c), false); assert.equal(e.lotSib({ ...m, mode: 'hand' }, c), false);
  assert.match(read('app/js/engine.js'), /st0\.positions\.filter\(p => p !== skipPos && !this\.lotSib\?\.\(p, skipPos\)\)/);
  // 예전 결재 카드(➕ topUp = 회의 몫)인데 그 사이 코드 몫이 있으면 안 더 삼 (한 코인 한도)
  const r = engine(); const mm = lot({ id: 'meetA', via: 'meet', dk: undefined, cost: 50000 }), cc = lot({ id: 'codeA', cost: 47000 });
  r.e.st.positions = [mm, cc]; r.e.st.pending = pend({ topUp: 'meetA' }); await r.e.approve('승인');
  assert.equal(r.buys.length, 0); assert.ok(r.said.some(t => /코드 몫·회의 몫이 다 있어/.test(t)), r.said.join('\n'));
  cc.cost = 20000; r.e.st.pending = pend({ topUp: 'meetA', krw: 20000 }); await r.e.approve('승인'); assert.equal(r.buys.length, 1, '남은 30,000원 안이면 회의가 더 삼'); assert.equal(r.e.lotTop, null);
});
