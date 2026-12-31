// 📈 v228.173 주식 v1.0 최종안 30:50:20 (🏦 금고 VOO · ⚔ 본진 SPXL/TQQQ 200일선 · 🎯 스윙 NVDL) + 매달 적립 + 🔒 수익 확정 (모의만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('../../app/js/stockmock.js');
const C = await import('../../app/js/stockcore.js');
const G = await import('../../app/js/stockguard.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MIN = 60e3, H = 3600e3;
const SYMS = ['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL'];
// 뉴욕 장 날 n개 · 종가 f(i) · 시가 = 종가 + 0.5 (그날 시가인지 확인용)
function mkBars(startD, n, f, open = i => f(i) + 0.5) {
  const out = []; let d = C.usDay(startD).open ? startD : C.nextUsOpenDay(startD);
  for (let i = 0; i < n; i++, d = C.nextUsOpenDay(d)) { const c = f(i), o = open(i), s = C.usDaySessions(d); out.push({ d, t: s.open, o, h: Math.max(o, c), l: Math.min(o, c), c, ac: c, v: 1e6 }); }
  return out;
}
const mkBy = (startD, n, fs) => Object.fromEntries(SYMS.map(s => [s, mkBars(startD, n, fs[s] || (() => 100))]));
const slice = (by, i) => Object.fromEntries(Object.entries(by).map(([s, b]) => [s, b.slice(0, i + 1)]));
const cfgOf = (o = {}) => M.v1Cfg({ stockMockCapUSD: 10000, ...o });
// 매일 마감 + 1분에 한 걸음 (시가 체결은 다음 날 마감 걸음이 그 날 시가로 맞춤)
function run(by, i0, i1, cfg, st = null, ev = [], hook = null) {
  for (let i = i0; i <= i1; i++) { const d = by.SPXL[i].d, c = typeof cfg === 'function' ? cfg(i, d) : cfg; const r = M.v1Step(st, slice(by, i), M.decideAt(d) + MIN, { cfg: c }); st = r.st; ev.push(...r.ev); hook?.(i, st, r.ev); }
  return { st, ev };
}
const sum = a => a.reduce((x, y) => x + y, 0);
const trd = (st, s, side) => st.trades.filter(x => x.sym === s && (!side || x.side === side));

test('💵 입금: 30/50/20 → 본진 3:2 · 스윙 NVDL 100% 또는 반반 · 같은 id 한 번만 · 잘못된 값 막음', () => {
  const by = mkBy('2025-01-02', 230, { SPXL: i => 100 + i, TQQQ: i => 100 + i });
  let st = M.v1Init({ barsBy: by, now: M.decideAt(by.SPXL[229].d) + MIN, cfg: cfgOf() });
  assert.equal(st.v, 2); assert.deepEqual(st.deps.map(x => x.id), ['start']);
  const W = () => Object.fromEntries(M.V1.keys.map(([w, s]) => [`${w}.${s}`, st.w[w][s].cash]));
  assert.deepEqual(W(), { 'vault.VOO': 3000, 'core.SPXL': 3000, 'core.TQQQ': 2000, 'swing.NVDL': 2000, 'swing.TSLL': 0 });
  const r = M.stkDeposit(st, { id: 'm1', usd: 1000, at: Date.now(), source: 'manual' }, { cfg: cfgOf() });
  assert.equal(r.ok, true); assert.deepEqual(r.parts, { vault: 300, core: 500, swing: 200 });
  assert.equal(M.stkDeposit(st, { id: 'm1', usd: 1000 }, { cfg: cfgOf() }).dup, true, '같은 id 두 번 없음');
  for (const bad of [{ id: 'x', usd: 0 }, { id: 'x', usd: -5 }, { id: 'x', usd: 2e7 }, { id: 'a b', usd: 10 }, { id: '', usd: 10 }, { id: 'x', usd: 'abc' }]) assert.equal(M.stkDeposit(st, bad, { cfg: cfgOf() }).ok, false, JSON.stringify(bad));
  const half = cfgOf({ stockSwingMode: 'half' });
  M.stkDeposit(st, { id: 'm2', usd: 1001, source: 'auto' }, { cfg: half });
  assert.equal(st.w.swing.NVDL.cash, 2200 + 100.1); assert.equal(st.w.swing.TSLL.cash, 100.1);
  assert.ok(Math.abs(sum(Object.values(W())) - 12001) < 1e-6, '나눈 합 = 넣은 돈');
  assert.deepEqual(st.deps.map(x => [x.id, x.src]), [['start', 'start'], ['m1', 'manual'], ['m2', 'auto']]);
  // ⚙ 설정 → 입금 목록 (잘못된 줄은 버림 · 60개까지)
  assert.deepEqual(M.v1Cfg({ stockDeps: [{ id: 'ok1', usd: '12.345', at: 5 }, { id: 'bad id', usd: 1, at: 1 }, { id: 'x', usd: 1 }, null] }).deps, [{ id: 'ok1', usd: 12.35, at: 5 }]);
  const c0 = M.v1Cfg({}); assert.deepEqual([c0.swingMode, c0.lockMode, c0.dcaDay, c0.dcaUSD, c0.cap], ['nvdl', 'auto', 1, 0, 10000]);
  assert.equal(M.v1Cfg({ stockDcaDay: 31 }).dcaDay, 1); assert.equal(M.v1Cfg({ stockDcaDay: 28 }).dcaDay, 28);
});

test('⚔ 본진: 200일선 아래 → 다음 시가 전부 팖 · 입금은 대기 현금 · 다시 넘는 날 종가 → 다음 날 시가에 한 번에 (미래 안 봄)', () => {
  const spxl = i => (i < 200 ? 100 : i < 220 ? 101 + (i - 200) : i < 240 ? 60 : 200);
  const by = mkBy('2025-01-02', 245, { SPXL: spxl });
  const dI = i => by.SPXL[i].d;
  const cfgFn = (i) => cfgOf({ stockDeps: i >= 226 ? [{ id: 'bear1', usd: 1000, at: M.decideAt(dI(225)) + 2 * H }] : [] });
  let { st } = run(by, 205, 219, cfgFn);
  assert.ok(st.w.core.SPXL.qty > 0, '보유'); const q0 = st.w.core.SPXL.qty;
  ({ st } = run(by, 220, 220, cfgFn, st));
  assert.equal(st.pend['core.SPXL'].act, 'sell'); assert.equal(st.pend['core.SPXL'].atD, dI(221)); assert.equal(st.w.core.SPXL.qty, q0, '종가 날엔 아직 안 팖');
  ({ st } = run(by, 221, 239, cfgFn, st));
  const sell = trd(st, 'SPXL', 'sell')[0]; assert.equal(sell.d, dI(221)); assert.equal(sell.px, spxl(221) + 0.5, '다음 날 시가'); assert.equal(sell.why, 'core200');
  assert.equal(st.w.core.SPXL.qty, 0);
  const pile = st.w.core.SPXL.cash; assert.ok(pile > sell.usd + 299, '판 돈 + 입금 몫(30%) 이 대기 현금');
  assert.equal(trd(st, 'SPXL', 'buy').filter(x => x.d > dI(221)).length, 0, '아래 있는 동안 안 삼');
  assert.ok(trd(st, 'VOO', 'buy').some(x => x.d === dI(226) && Math.abs(x.usd - 300) < 1e-6), '금고는 입금 뒤 첫 시가에 30% 를 삼 (하락장이어도)');
  // 다시 넘는 날(240) 종가 걸음: 아직 안 삼 · 다음 날(241) 시가 걸음에 대기 현금 전부
  ({ st } = run(by, 240, 240, cfgFn, st));
  assert.equal(st.w.core.SPXL.qty, 0); assert.equal(st.pend['core.SPXL'].act, 'buy'); assert.equal(st.pend['core.SPXL'].atD, dI(241));
  ({ st } = run(by, 241, 241, cfgFn, st));
  const b2 = trd(st, 'SPXL', 'buy').at(-1); assert.equal(b2.d, dI(241)); assert.equal(b2.px, spxl(241) + 0.5); assert.ok(Math.abs(b2.usd - pile) < 1e-6, '모아 둔 현금 한 번에'); assert.equal(st.w.core.SPXL.cash, 0);
  // TQQQ 는 자기 200일선 (100 = 100 → 같으면 보유)
  assert.ok(st.w.core.TQQQ.qty > 0 && !trd(st, 'TQQQ', 'sell').length);
});

test('🏦 금고 VOO: 200일선 아래로 폭락해도 규칙으로 절대 안 팖 · 🎯 스윙은 SPXL 200일선만 (NVDL 자기 선·20/50일선 안 봄) · 반반이면 TSLL 도', () => {
  const voo = i => (i < 200 ? 100 : 40), nvdl = i => (i < 200 ? 100 : 50); // VOO·NVDL 자기 200일선 아래
  const spxl = i => (i < 200 ? 100 : i < 215 ? 110 : 50);
  const by = mkBy('2025-01-02', 225, { VOO: voo, NVDL: nvdl, SPXL: spxl, TSLL: i => (i < 200 ? 100 : 30) });
  const { st } = run(by, 205, 224, cfgOf({ stockSwingMode: 'half' }));
  assert.equal(trd(st, 'VOO', 'sell').length, 0, '금고는 안 팖'); assert.ok(st.w.vault.VOO.qty > 0);
  const nb = trd(st, 'NVDL', 'buy'), ns = trd(st, 'NVDL', 'sell');
  assert.equal(nb[0].d, by.SPXL[206].d, 'NVDL 이 자기 200일선 아래여도 SPXL 위면 삼'); assert.equal(trd(st, 'TSLL', 'buy')[0].d, by.SPXL[206].d, '반반이면 TSLL 도');
  assert.equal(ns[0].d, by.SPXL[216].d, 'SPXL 이 아래로 → 다음 시가에 스윙 전부 현금'); assert.equal(ns[0].why, 'swingSPXL'); assert.equal(trd(st, 'TSLL', 'sell')[0].d, by.SPXL[216].d);
  assert.equal(st.w.swing.NVDL.qty + st.w.swing.TSLL.qty, 0);
  assert.ok(!/sma: 20\b|sma: 50\b|20일선|50일선/.test(JSON.stringify(M.STK_REG)), '20/50일선 없음');
  assert.deepEqual({ ...M.STK_REG.swingSPXL.params }, { sma: 200, src: 'adjclose', cmp: 'gte', on: 'SPXL' });
  // NVDL 100% 로 바꾸면: TSLL 팔고 → TSLL 현금은 같은 스윙 지갑의 NVDL 칸으로만
  const by2 = mkBy('2025-01-02', 240, { SPXL: i => (i < 200 ? 100 : 120) });
  let s2 = run(by2, 205, 220, cfgOf({ stockSwingMode: 'half' })).st; assert.ok(s2.w.swing.TSLL.qty > 0);
  const core0 = s2.w.core.SPXL.cash + s2.w.core.TQQQ.cash;
  s2 = run(by2, 221, 225, cfgOf({ stockSwingMode: 'nvdl' }), s2).st;
  assert.equal(s2.w.swing.TSLL.qty, 0); assert.equal(s2.w.swing.TSLL.cash, 0); assert.ok(s2.w.swing.NVDL.qty > 0);
  assert.equal(s2.w.core.SPXL.cash + s2.w.core.TQQQ.cash, core0, '다른 지갑으로 안 감');
});

test('🔒 수익 확정 계산: 딱 80% 에서 걸림 · 79.99% 는 안 걸림 · 판 금액 = 레버리지 − 0.70 × 전체 · 값 비율대로 · 대기 현금은 안 셈 · 같은 날 매도 신호 칸은 뺌', () => {
  const mk = (q, cash = {}) => { const st = { v: 2, w: M.v1Wallets(), px: Object.fromEntries(SYMS.map(s => [s, { d: 'x', c: 100 }])), pend: {}, deps: [], bh: {} }; for (const [k, v] of Object.entries(q)) { const [w, s] = k.split('.'); st.w[w][s].qty = v; } for (const [k, v] of Object.entries(cash)) { const [w, s] = k.split('.'); st.w[w][s].cash = v; } return st; };
  const st = mk({ 'vault.VOO': 20, 'core.SPXL': 48, 'core.TQQQ': 20, 'swing.NVDL': 12 }); // 2000 · 4800 · 2000 · 1200 → 80%
  const p = M.lockPlan(st, 'd', 'n');
  assert.ok(p); assert.equal(p.levPct, 80); assert.equal(p.ex, 1000); assert.equal(p.frac, 0.125);
  assert.deepEqual(p.parts, { 'core.SPXL': 600, 'core.TQQQ': 250, 'swing.NVDL': 150 }); assert.equal(sum(Object.values(p.parts)), p.lev - 0.7 * p.tot);
  assert.equal(M.lockPlan(mk({ 'vault.VOO': 20.01, 'core.SPXL': 47.99, 'core.TQQQ': 20, 'swing.NVDL': 12 }), 'd', 'n'), null, '79.99%');
  // 대기 현금은 레버리지가 아님 (본진이 현금으로 80% 넘게 있어도 안 걸림)
  assert.equal(M.lockPlan(mk({ 'vault.VOO': 10 }, { 'core.SPXL': 8000, 'swing.NVDL': 1000 }), 'd', 'n'), null);
  // 🐞 v228.173 검토: 같은 날 매도 신호(SPXL) 칸은 다음 시가에 어차피 현금 → 레버리지 합계에서도 뺌 (82% 인 날 SPXL 이탈 → SPXL 만 팔고 확정 없음)
  const s3 = mk({ 'vault.VOO': 18, 'core.SPXL': 50, 'core.TQQQ': 20, 'swing.NVDL': 12 }); s3.pend['core.SPXL'] = { act: 'sell', atD: 'n' };
  assert.equal(M.lockPlan(s3, 'd', 'n'), null, '82% 라도 SPXL 매도 뒤 남는 레버리지 32% → 확정 안 함 (겹쳐 팔기 없음)');
  // 매도 칸을 빼고도 80% 넘으면: 남는 칸만으로 계산 (레버리지 = 남는 칸 값)
  const s4 = mk({ 'vault.VOO': 5, 'core.SPXL': 10, 'core.TQQQ': 50, 'swing.NVDL': 35 }); s4.pend['core.SPXL'] = { act: 'sell', atD: 'n' };
  const p4 = M.lockPlan(s4, 'd', 'n'); assert.deepEqual(p4.ks, ['core.TQQQ', 'swing.NVDL']); assert.equal(p4.lev, 8500); assert.equal(p4.ex, 1500); assert.equal(sum(Object.values(p4.parts)), 1500);
  assert.equal(M.V1.lockAt, 0.8); assert.equal(M.V1.lockTo, 0.7);
});

test('🔒 수익 확정 실행: 자동 → 다음 시가에 비율대로 팔고 그 돈으로 VOO (금고로만) · 수동 → 알림 + 계획 · 버튼 한 번에 한 번', () => {
  const up = i => (i < 200 ? 100 : 100 * 1.06 ** (i - 199));
  const by = mkBy('2025-01-02', 240, { SPXL: up, TQQQ: up, NVDL: up });
  const A = run(by, 205, 239, cfgOf());
  const locks = A.ev.filter(e => e.kind === 'lock'); assert.ok(locks.length >= 1); const L = locks[0];
  assert.ok(L.levPct >= 80); assert.equal(L.mode, 'auto');
  const lt = A.st.trades.filter(x => x.why === 'lock' && x.d === L.atD);
  assert.deepEqual(lt.map(x => x.sym).sort(), ['NVDL', 'SPXL', 'TQQQ']);
  const vb = A.st.trades.find(x => x.sym === 'VOO' && x.side === 'buy' && x.d === L.atD);
  assert.ok(vb && Math.abs(vb.usd - sum(lt.map(x => x.usd))) < 1e-4, '판 돈 전부 VOO 로 (같은 시가)');
  assert.ok(A.st.lock.n >= 1 && A.st.lock.usd > 0);
  for (const x of lt) assert.ok(Math.abs(x.px - (up(by.SPXL.findIndex(b => b.d === L.atD)) + 0.5)) < 1e-5, '다음 날 시가');
  // 수동: 계획만 · 아무것도 안 팖 → '수익 확정 실행' (stockLockReq) → 다음 시가 · 같은 요청 두 번은 한 번
  const Bm = run(by, 205, 239, cfgOf({ stockLockMode: 'manual' }));
  assert.equal(Bm.st.trades.filter(x => x.why === 'lock').length, 0); assert.ok(Bm.st.lock.plan); assert.ok(Bm.ev.some(e => e.kind === 'lock' && e.mode === 'manual'));
  const dL = by.SPXL[239].d, tReq = M.decideAt(dL) + 2 * H, cR = cfgOf({ stockLockMode: 'manual', stockLockReq: 'r1' });
  assert.equal(M.v1Due(Bm.st, tReq, cR), 'lock');
  let r = M.v1Step(Bm.st, by, tReq, { cfg: cR });
  const nd = C.nextUsOpenDay(dL);
  assert.ok(Object.entries(r.st.pend).filter(([, p]) => p.act === 'trim').every(([, p]) => p.atD === nd)); assert.ok(Object.values(r.st.pend).some(p => p.act === 'trim'));
  assert.equal(r.st.pend['vault.VOO'].act, 'buy'); assert.equal(r.st.lock.plan, null); assert.equal(r.st.lock.reqDone, 'r1');
  const r2 = M.v1Step(r.st, by, tReq + MIN, { cfg: cR }); assert.deepEqual(r2.st.pend, r.st.pend); assert.equal(M.v1Due(r2.st, tReq + MIN, cR), '');
  // 계획 없을 때 누르면 할 일 없음 (나중 계획에 안 붙음)
  const r3 = M.v1Step(A.st, by, tReq, { cfg: cfgOf({ stockLockReq: 'r9' }) }); assert.ok(r3.ev.some(e => /할 일 없음/.test(e.msg || ''))); assert.equal(r3.st.lock.reqDone, 'r9');
  // 알림 글
  assert.match(M.v1LockText(L), /^🔒 수익 확정: 레버리지 \d+% ≥ 80% → \$[\d,]+ 를 다음 개장 시가에 팔아 VOO 로 \(모의\)$/);
});

test('🧱 지갑끼리 안 섞임: 입금 몫 + 판 돈 − 산 돈 (+ 🔒 확정 돈은 금고로만) = 지갑 현금 · 금고는 규칙 매도 0', () => {
  let x = 7; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const walk = (vol) => { let p = 100; const a = []; for (let i = 0; i < 420; i++) { p *= 1 + (rnd() - 0.48) * vol; a.push(p); } return i => a[i]; };
  const by = mkBy('2024-01-02', 420, { VOO: walk(0.02), SPXL: walk(0.06), TQQQ: walk(0.07), NVDL: walk(0.08), TSLL: walk(0.09) });
  const { st } = run(by, 205, 419, cfgOf({ stockDcaUSD: 1000, stockDcaDay: 3, stockSwingMode: 'half' }));
  assert.ok(st.deps.filter(d => d.src === 'auto').length >= 8);
  const parts = w => sum(st.deps.map(d => d.parts[w] || 0));
  for (const w of ['vault', 'core', 'swing']) {
    const T = st.trades.filter(t => t.wal === w), cash = sum(Object.values(st.w[w]).map(b => b.cash));
    const flow = parts(w) + sum(T.filter(t => t.side === 'sell' && t.why !== 'lock').map(t => t.usd)) - sum(T.filter(t => t.side === 'buy').map(t => t.usd))
      + (w === 'vault' ? sum(st.trades.filter(t => t.why === 'lock').map(t => t.usd)) : 0);
    assert.ok(Math.abs(flow - cash) < 0.01, `${w}: ${flow} vs ${cash}`);
  }
  assert.equal(st.trades.filter(t => t.sym === 'VOO' && t.side === 'sell').length, 0);
  assert.ok(st.trades.every(t => t.wal !== 'vault' || t.why === 'vault'), '금고 거래는 금고 규칙 매수뿐');
});

test('🔁 자동 적립: 한 달 한 번 · 그날 뒤 첫 마감 · 휴장일·28일(2월 일요일)·서머타임 · 다시 켜도(밀린 날 한꺼번에) 똑같음 · 켠 날부터', () => {
  const by = mkBy('2026-01-02', 330, {}); // ~2027-04
  const i0 = 205, i1 = 329, dIdx = d => by.SPXL.findIndex(b => b.d === d);
  const daily = run(by, i0, i1, cfgOf({ stockDcaUSD: 500, stockDcaDay: 28 })).st;
  const auto = daily.deps.filter(d => d.src === 'auto');
  assert.equal(new Set(auto.map(d => d.id)).size, auto.length, '달마다 한 번');
  const feb = auto.find(d => d.id === 'auto:2027-02'), mar = auto.find(d => d.id === 'auto:2027-03');
  assert.equal(feb.d, C.nextUsOpenDay('2027-03-01'), '2/28 일요일 → 3/1 월 마감 → 3/2 시가'); assert.equal(mar.d, C.nextUsOpenDay('2027-03-29'), '3/28 일요일 → 3/29 마감 (서머타임 3/14 넘어도 그대로)');
  // 다시 켜기: 6일씩 꺼졌다 켜져도 같은 입금·같은 거래
  let st = run(by, i0, i0, cfgOf({ stockDcaUSD: 500, stockDcaDay: 28 })).st;
  for (let i = i0 + 6; i <= i1; i += 6) st = M.v1Step(JSON.parse(JSON.stringify(st)), slice(by, i), M.decideAt(by.SPXL[i].d) + 3 * H, { cfg: cfgOf({ stockDcaUSD: 500, stockDcaDay: 28 }) }).st;
  st = M.v1Step(st, by, M.decideAt(by.SPXL[i1].d) + 3 * H, { cfg: cfgOf({ stockDcaUSD: 500, stockDcaDay: 28 }) }).st;
  assert.deepEqual(st.deps.map(d => [d.id, d.d]), daily.deps.map(d => [d.id, d.d]));
  assert.deepEqual(st.trades.map(t => [t.id, t.qty]), daily.trades.map(t => [t.id, t.qty]));
  // 크리스마스 (12/25 금 휴장 · 주말) → 12/28 월 마감
  const xm = run(by, i0, dIdx('2027-01-05'), cfgOf({ stockDcaUSD: 500, stockDcaDay: 25 })).st;
  assert.equal(xm.deps.find(d => d.id === 'auto:2026-12').d, C.nextUsOpenDay('2026-12-28'));
  // 같은 마감을 또 보거나 늦게 다시 봐도 더 안 넣음
  const again = M.v1Step(xm, slice(by, dIdx('2027-01-05')), M.decideAt('2027-01-05') + 5 * H, { cfg: cfgOf({ stockDcaUSD: 500, stockDcaDay: 25 }) }).st;
  assert.equal(again.deps.length, xm.deps.length);
  // 켠 날부터 (지난달·이번 달 지난 날은 소급 안 함): 1/20 에 1일 적립을 켬 → 1월은 없음 · 2월 첫 장 날(2/1 월) 마감
  const iOn = dIdx('2027-01-20'); let s5 = run(by, i0, iOn, cfgOf()).st;
  const cOn = cfgOf({ stockDcaUSD: 300, stockDcaDay: 1 });
  assert.equal(M.v1Due(s5, M.decideAt('2027-01-20') + 2 * H, cOn), 'dca');
  s5 = M.v1Step(s5, slice(by, iOn), M.decideAt('2027-01-20') + 2 * H, { cfg: cOn }).st; assert.equal(s5.dca.since, '2027-01-20');
  s5 = run(by, iOn + 1, dIdx('2027-02-03'), cOn, s5).st;
  assert.deepEqual(s5.deps.filter(d => d.src === 'auto').map(d => [d.id, d.d]), [['auto:2027-02', '2027-02-02']]);
  // 끄면 since 지움 (다시 켜면 그날부터)
  assert.equal(M.v1Step(s5, slice(by, dIdx('2027-02-03')), M.decideAt('2027-02-03') + 2 * H, { cfg: cfgOf() }).st.dca.since, '');
});

test('🔁 예전 v172 S2 장부 → v2 (본진 SPXL 칸 · 거래·자산 곡선 그대로 · 한 번만) → 그다음은 v1.0 규칙', () => {
  const by = mkBy('2025-01-02', 240, { SPXL: i => (i < 200 ? 100 : 100 + (i - 199)) });
  const sp = by.SPXL;
  let v1 = M.mockStep(null, sp.slice(0, 206), M.decideAt(sp[205].d) + MIN).st;
  v1 = M.mockStep(v1, sp.slice(0, 210), M.decideAt(sp[209].d) + MIN).st;
  assert.equal(v1.v, 1); assert.ok(v1.qty > 0 && v1.trades.length === 1);
  const st = M.v1Migrate(v1, 123);
  assert.equal(st.v, 2); assert.equal(st.w.core.SPXL.qty, v1.qty); assert.equal(st.w.core.SPXL.cash, v1.cash); assert.ok(Math.abs(st.w.core.SPXL.avgCost - v1.buyNet / v1.qty) < 1e-6);
  for (const [w, s] of M.V1.keys) if (!(w === 'core' && s === 'SPXL')) assert.deepEqual([st.w[w][s].cash, st.w[w][s].qty], [0, 0], `${w}.${s}`);
  assert.equal(st.trades[0].id, v1.trades[0].id); assert.equal(st.trades[0].wal, 'core'); assert.equal(st.eq.length, v1.eq.length); assert.equal(st.lastD, v1.lastD);
  assert.deepEqual(st.deps.map(d => [d.id, d.usd, d.src]), [['v1-start', 10000, 'v1']]); assert.equal(st.proof, null, '전략 지문 바뀜 → 증명 처음부터');
  assert.equal(M.v1Migrate(st), st, 'v2 는 그대로'); assert.deepEqual(M.v1Migrate(v1, 123), st, '같은 값 → 같은 결과');
  assert.equal(M.v1Due(v1, Date.now()), 'migrate');
  const r = M.v1Step(v1, slice(by, 212), M.decideAt(sp[212].d) + MIN, { cfg: cfgOf() });
  assert.ok(r.ev.some(e => e.kind === 'migrate')); assert.equal(r.st.v, 2); assert.equal(r.st.ver, M.v1Version());
  // 옮긴 장부는 SPXL 100% (레버리지 100%) → 첫 마감 확인에서 🔒 수익 확정이 걸려 70% 까지 VOO 로 (README 에 적음)
  const L = r.ev.find(e => e.kind === 'lock'); assert.ok(L && L.levPct >= 99, '레버리지 100% → 확정');
  const vb = r.st.trades.filter(x => x.sym === 'VOO'); assert.ok(vb.length === 1 && vb[0].d === L.atD);
  assert.ok(Math.abs(vb[0].usd - r.st.lock.usd - L.net) < 0.01, 'VOO 는 확정 돈 + 줄인 SPXL 매수 돈 (v228.174 ② 매수부터 줄임)'); assert.ok(L.net > 0 && L.cut['core.SPXL'] > 0);
  assert.ok(Math.abs(r.st.w.core.SPXL.qty / v1.qty - 0.7) < 0.03, 'SPXL 약 30% 를 팖 (남은 현금은 금고로 · 같은 날 SPXL 사고팔기 없음)'); assert.ok(!r.st.trades.some(x => x.sym === 'SPXL' && x.side === 'buy' && x.d === L.atD));
  // 백업 모양: v2 장부도 받음
  assert.match(read('app/js/backup.js'), /v\.v === 2 && !!v\.w/);
  // 🐞 v228.173 검토: 자동 적립을 켠 채로 옮겨도 예전 시작일(startAt)로 소급하지 않음 (옮긴 날부터)
  const old = { ...v1, startAt: Date.UTC(2025, 0, 2) }, now2 = M.decideAt(sp[212].d) + MIN;
  const mg = M.v1Migrate(old, now2, cfgOf({ stockDcaUSD: 500 }));
  assert.equal(mg.dca.since, C.etDate(now2)); assert.equal(M.v1Migrate(old, now2, cfgOf()).dca.since, '');
  const r2 = M.v1Step(old, slice(by, 212), now2, { cfg: cfgOf({ stockDcaUSD: 500, stockDcaDay: 1 }) });
  assert.equal(r2.st.deps.filter(x => x.src === 'auto').length, 0, '지난달들 자동 적립 소급 없음');
});

test('🐞 ② 먼저 → ① 다시 계산: 레버리지 82% 인 날 SPXL 이 200일선 아래로 마감 → SPXL 만 전부 팔고 수익 확정(추가 매도·VOO 매수)은 안 걸림', () => {
  const by = mkBy('2025-01-02', 225, { SPXL: i => (i < 220 ? 100 : 99) }); // 평평 100 → 220 날 99 (자기 200일선 아래)
  const sellD = by.SPXL[220].d, nextD = by.SPXL[221].d;
  let { st } = run(by, 205, 219, cfgOf());
  // 레버리지 82% 장부: VOO 18 · SPXL 50 · TQQQ 20 · NVDL 12 주 (값 100) · 현금 0
  for (const [w, s] of M.V1.keys) Object.assign(st.w[w][s], { cash: 0, qty: { VOO: 18, SPXL: 50, TQQQ: 20, NVDL: 12, TSLL: 0 }[s], avgCost: 100 });
  st.pend = {}; const n0 = st.lock.n || 0, t0 = st.trades.length;
  const r = M.v1Step(st, slice(by, 220), M.decideAt(sellD) + MIN, { cfg: cfgOf() });
  const lv = M.v1Value(r.st); assert.ok(lv.levPct > 81.5 && lv.levPct < 82.5, `레버리지 ${lv.levPct}%`);
  assert.equal(r.st.pend['core.SPXL'].act, 'sell'); assert.equal(r.ev.filter(e => e.kind === 'lock').length, 0, '82% 여도 SPXL 매도 뒤 남는 레버리지(32%)로 다시 계산 → 확정 없음');
  assert.ok(!Object.values(r.st.pend).some(p => p.act === 'trim'));
  const r2 = M.v1Step(r.st, slice(by, 221), M.decideAt(nextD) + MIN, { cfg: cfgOf() });
  const td = r2.st.trades.slice(t0).filter(x => x.d === nextD);
  // 규칙 매도만: SPXL (자기 200일선) + NVDL (스윙은 SPXL 거름) 전부 · 🔒 줄이기 매도 없음
  assert.deepEqual(td.filter(x => x.side === 'sell').map(x => [x.sym, x.why]).sort(), [['NVDL', 'swingSPXL'], ['SPXL', 'core200']]);
  assert.equal(td.filter(x => x.why === 'lock').length, 0); assert.equal(td.filter(x => x.sym === 'VOO').length, 0, 'VOO 추가 매수 없음'); assert.equal(r2.st.lock.n || 0, n0);
  assert.equal(r2.st.w.core.TQQQ.qty, 20, 'TQQQ 는 안 건드림');
});

test('🚨 현금 범위: 스윙만 · 본진만 · 전부(레버리지만 · v228.174 VOO 금고는 그대로) · 장 밖이면 다음 개장 · ▶ 다시 시작은 그 범위만 · 멈춘 동안 입금은 대기', () => {
  const by = mkBy('2025-01-02', 230, { SPXL: i => 100 + i, TQQQ: i => 100 + i });
  let st = run(by, 205, 210, cfgOf()).st;
  for (const s of ['VOO', 'SPXL', 'TQQQ', 'NVDL']) assert.ok(trd(st, s, 'buy').length, s);
  const night = M.decideAt(by.SPXL[210].d) + 3 * H, nd = C.nextUsOpenDay(by.SPXL[210].d), sl = slice(by, 210);
  const step = (o, t = night, s0 = st) => M.v1Step(s0, sl, t, { cfg: cfgOf(o) });
  let r = step({ stockHaltSwing: true });
  assert.deepEqual(Object.entries(r.st.pend).map(([k, p]) => [k, p.act, p.why, p.atD]), [['swing.NVDL', 'sell', 'flat', nd]]);
  r = step({ stockHaltCore: true });
  assert.deepEqual(Object.keys(r.st.pend).sort(), ['core.SPXL', 'core.TQQQ']);
  r = step({ stockMockHalt: true });
  assert.deepEqual(Object.keys(r.st.pend).sort(), ['core.SPXL', 'core.TQQQ', 'swing.NVDL'], '전부 = 레버리지만 (VOO 는 절대 안 팖)'); assert.ok(Object.values(r.st.pend).every(p => p.why === 'flat'));
  assert.equal(M.v1Due(st, night, cfgOf({ stockMockHalt: true })), 'halt');
  // 멈춘 동안 입금: 레버리지 몫은 대기 · 금고 몫은 그대로 적립 매수 (금고는 멈추지 않음)
  const r2 = M.v1Step(r.st, sl, night + MIN, { cfg: cfgOf({ stockMockHalt: true, stockDeps: [{ id: 'h1', usd: 1000, at: night }] }) });
  assert.equal(r2.st.pend['vault.VOO'].act, 'buy'); assert.equal(r2.st.w.vault.VOO.cash, 300); assert.equal(r2.st.pend['core.SPXL'].why, 'flat');
  // ▶ 다시 시작 (팔기 전): '현금' 매도 취소 · 보유 그대로 · 금고 대기 현금은 다음 시가에 삼
  const r3 = M.v1Step(r2.st, sl, night + 2 * MIN, { cfg: cfgOf({ stockDeps: [{ id: 'h1', usd: 1000, at: night }] }) });
  assert.ok(!Object.values(r3.st.pend).some(p => p.why === 'flat')); assert.equal(r3.st.pend['vault.VOO'].act, 'buy'); assert.equal(r3.st.w.core.SPXL.qty, st.w.core.SPXL.qty);
  // 장 중이면 지금 값으로 바로 (스윙만)
  const today = C.nextUsOpenDay(by.SPXL[210].d), iT = by.SPXL.findIndex(b => b.d === today), tIn = M.fillAt(today) + 2 * H;
  const part = slice(by, iT); part.NVDL = part.NVDL.map(b => (b.d === today ? { ...b, c: 333 } : b));
  const r4 = M.v1Step(st, part, tIn, { cfg: cfgOf({ stockHaltSwing: true }) });
  const f = r4.st.trades.find(x => x.sym === 'NVDL' && x.why === 'flat'); assert.ok(f); assert.equal(f.px, 333); assert.equal(r4.st.w.swing.NVDL.qty, 0); assert.ok(r4.st.w.core.SPXL.qty > 0 && r4.st.w.vault.VOO.qty > 0);
  // 'flat' 매도는 증명에서 빠짐
  assert.ok(!M.v1ProofLines(r4.st, tIn)[0].includes('거래 1/'));
});

test('🃏 카드: 지갑 3줄 · 200일선 거리 (스윙은 SPXL 것) · 레버리지 % vs 70% · 🔒 배지 · 버튼 (입금 · 수익 확정 · 🚨 셋) · 390px 접는 묶음', async () => {
  const K = await import('../../app/js/stockseats.js');
  const up = i => (i < 200 ? 100 : 100 * 1.06 ** (i - 199));
  const by = mkBy('2025-01-02', 240, { SPXL: up, TQQQ: up, NVDL: up });
  const cm = cfgOf({ stockLockMode: 'manual', stockDcaUSD: 1000, stockDcaDay: 5 });
  const { st } = run(by, 205, 239, cm), now = M.decideAt(by.SPXL[239].d) + H;
  const cd = M.v1Card(st, now, { cfg: cm });
  assert.equal(cd.badge, '🔒 수익 확정');
  const L = h => cd.secs.find(x => x.h === h).lines;
  assert.match(L('💼 지갑 (30:50:20)')[0], /^🏦 금고 VOO \$[\d,]+ \(\d+%\) · 대기 \$[\d,]+$/);
  assert.ok(L('📍 보유 · 200일선').some(l => /^NVDL [\d.]+주 \$[\d,]+ · 평단 \$[\d,.]+ · SPXL 200일선 \+/.test(l)), L('📍 보유 · 200일선').join('|'));
  assert.match(L('🔒 수익 확정')[0], /^레버리지 \d+% \(다음 시가 뒤 · 목표 70% · 80% 되면 확정\) · 🔒 수익 확정$/); assert.ok(L('🔒 수익 확정')[1].includes('전체(VOO + 레버리지 + 모든 대기 현금)'));
  assert.ok(L('💵 적립')[0].startsWith('🔁 자동 적립: 매달 5일 $1,000'));
  const ids = cd.btns.map(b => b.id);
  assert.deepEqual(ids, ['stk-dep', 'stk-lock', 'stk-flat-swing', 'stk-flat-core', 'stk-flat']);
  assert.equal(cd.btns.find(b => b.id === 'stk-flat').t, '🚨 전부 현금 (레버리지만 · VOO 금고는 그대로)');
  assert.ok(!M.v1Card(st, now, { cfg: cfgOf() }).btns.some(b => b.id === 'stk-lock'), '자동이면 실행 단추 없음');
  const h = K.stkSheetHtml('STK_CODE', now, undefined, false, cd);
  for (const s of ['<details class="stk-sec" open><summary>💼 지갑 (30:50:20)</summary>', 'id="stk-dep"', 'id="stk-lock"', 'id="stk-flat-swing"', 'id="stk-flat-core"', 'id="stk-flat"', 'class="stk-badge"', '모의만 · 실제 주문 없음', '🤖 주식 AI 꺼짐']) assert.ok(h.includes(s), s);
  // 멈춤이면 ▶ 다시
  const s2 = { ...st, halt: { all: false, core: true, swing: false } };
  assert.deepEqual(M.v1Card(s2, now, { cfg: cm }).btns.map(b => b.id).slice(-3), ['stk-flat-swing', 'stk-resume-core', 'stk-flat']);
  assert.ok(read('app/style.css').includes('#sheet-card .stk-btns{display:flex;flex-wrap:wrap'));
});

test('🔗 연결: 설정 (store · settingsui · index · main NUMS · 고르기) · 단추 · 두 번 확인 · 야후 길 = 7종목 (인버스 없음) · AI·주문 없음 · 고정 파일', async () => {
  const S = await import('../../app/js/store.js'), U = await import('../../app/js/settingsui.js');
  const D = S.DEFAULT_SETTINGS;
  assert.deepEqual([D.stockSwingMode, D.stockLockMode, D.stockDcaDay, D.stockDcaUSD, D.stockHaltCore, D.stockHaltSwing, D.stockMockCapUSD], ['nvdl', 'auto', 1, 0, false, false, 10000]);
  for (const k of ['stockSwingMode', 'stockLockMode', 'stockDcaDay', 'stockDcaUSD']) assert.equal(U.FIELDS[k][0], 'base', k);
  assert.equal(U.NUM_MIN.stockDcaDay, 1); assert.equal(U.NUM_MIN.stockDcaUSD, 0);
  const c = {}; U.numsSave(c, k => ({ stockDcaDay: '31', stockDcaUSD: '-5' })[k] ?? null, ['stockDcaDay', 'stockDcaUSD']); assert.deepEqual(c, { stockDcaDay: 28, stockDcaUSD: 0 });
  const html = read('app/index.html');
  for (const re of [/<select name="stockLockMode"><option value="auto">/, /<input name="stockDcaDay" type="number" step="1" min="1" max="28">/, /<input name="stockDcaUSD" type="number" step="100" min="0">/]) assert.match(html, re);
  const main = read('app/js/main.js');
  assert.match(main, /const NUMS = \[[^\]]*'stockMockCapUSD', 'stockDcaDay', 'stockDcaUSD'/);
  assert.match(main, /f\.elements\.stockSwingMode\.value = c\.stockSwingMode === 'half' \? 'half' : 'nvdl'/); assert.match(main, /c\.stockLockMode = f\.elements\.stockLockMode\.value === 'manual' \? 'manual' : 'auto'/);
  assert.match(main, /if \(on && scope === 'all' && !confirm\('한 번 더 확인: 레버리지만 현금으로 · VOO 금고는 그대로/, '전부 현금은 두 번 확인 (v228.174 레버리지만)');
  assert.match(main, /stkPatch\(LIVE \? \{ stockLiveDeps: list \} : \{ stockDeps: list \}/); assert.match(main, /if \(viewer\?\.on && viewer\.link\) \{\n\s+let fresh = null; try \{ const r = await viewer\.link\.get\('settings'\)/, '🐞 서버 모드 폰은 입금 전에 서버 목록 다시 읽음'); assert.match(main, /stkPatch\(\{ stockLockReq: `r\$\{Date\.now\(\)\.toString\(36\)\}` \}/);
  assert.match(main, /\['stk-flat-swing', 'swing', true\]/);
  // 야후 길 = 앱 목록 (Caddyfile 과 같음)
  assert.deepEqual([...M.YH_SYMS], ['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'QQQ']);
  const cf = read('relay/Caddyfile'), m = cf.match(/\^\/yahoo\/chart\/\(([A-Z|]+)\|KRW=X\|091160\\\.KS\|229200\\\.KS\|069500\\\.KS\)\$/); // 💵 v228.197 뒤 4개는 화면에 보여 주기만
  assert.deepEqual(m[1].split('|').sort(), [...M.YH_SYMS].sort());
  assert.doesNotMatch(read('app/js/stockmock.js').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n').replace(/\/\/ .*$/gm, ''), /SPXS|SPXU|SQQQ|UPRO|'\.\/(llm|ai|agents)\.js'/);
  // 주식 AI 영구 끔
  assert.equal(G.stkAiBudget({ stockAiBudgetKRW: 9999 }), 0); assert.equal(G.aiAllowed(0), false);
  assert.equal(C.STOCK_MODE, 'mock'); assert.equal(C.LIVE_ALLOWED, false);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']) assert.doesNotMatch(read('app/js/' + f), /stockmock|stockDeps|stockLock/, f);
  // 비용 편도 0.13% · 지문
  assert.equal(M.V1.costPct, 0.13); assert.match(M.v1Version(), /^v1-[0-9a-f]{8}$/);
  assert.notEqual(M.v1Version(M.STK_REG, { ...M.V1, lockAt: 0.85 }), M.v1Version());
});

test('🏃 돌리기: 입금 기록 → 다음 걸음에 반영 (요청 30분 안이면 일봉 다시 안 받음) · 🔒 알림 텔레그램은 그날 한 번 · 기록에 비밀 없음', async () => {
  G.stkGuardReset();
  const up = i => (i < 200 ? 100 : 100 * 1.06 ** (i - 199));
  const by = mkBy('2025-01-02', 236, { SPXL: up, TQQQ: up, NVDL: up });
  const yj = b => ({ chart: { result: [{ timestamp: b.map(x => x.t / 1000), indicators: { quote: [{ open: b.map(x => x.o), high: b.map(x => x.h), low: b.map(x => x.l), close: b.map(x => x.c), volume: b.map(x => x.v) }], adjclose: [{ adjclose: b.map(x => x.ac) }] } }] } });
  let upto = 205, t = M.decideAt(by.SPXL[205].d) + MIN, n = 0;
  const fetchImpl = async url => { n++; const s = url.match(/\/yahoo\/chart\/([A-Z]+)$/)?.[1]; if (s && by[s]) return { ok: true, status: 200, json: async () => yj(by[s].slice(0, upto + 1)) }; return { ok: false, status: 502, json: async () => ({}) }; };
  const m = new Map(), io = { load: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), save: (k, v) => { m.set(k, JSON.stringify(v)); } };
  const cfg = { stockMock: true, stockMockCapUSD: 10000, relayKey: 'RK_SECRET_9', stockDeps: [] }, tgs = [];
  const R = M.makeStockMock({ io, cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => cfg.relayKey, tossKey: async () => false, tg: (x, k) => tgs.push([x, k]), fetchImpl, now: () => t });
  assert.equal(await R.step(), 'start');
  const n0 = n; t += 10 * MIN; cfg.stockDeps = [{ id: 'mabc', usd: 2000, at: t }];
  assert.equal(await R.kick(), 'deposit'); assert.equal(n, n0, '30분 안: 일봉 다시 안 받음');
  assert.equal(io.load('stockMock').deps.at(-1).id, 'mabc'); assert.equal(await R.kick(), 'idle');
  assert.match(JSON.stringify(io.load('stockLog')), /💵 입금 \$2000 \(manual\)/);
  for (upto = 206; upto <= 235; upto++) { t = M.decideAt(by.SPXL[upto].d) + MIN; await R.kick(); }
  const locks = tgs.filter(x => x[1].startsWith('stklock:'));
  assert.ok(locks.length >= 1); assert.equal(new Set(locks.map(x => x[1])).size, locks.length, '그날 한 번');
  assert.match(locks[0][0], /^🔒 수익 확정: 레버리지 \d+% ≥ 80%/);
  const logs = JSON.stringify(io.load('stockLog'));
  assert.ok(!logs.includes('RK_SECRET_9')); assert.match(logs, /🔒 수익 확정 \$[\d.]+ → 금고 VOO/);
});
