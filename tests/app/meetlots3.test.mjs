// 🤝 v228.126 대표님 '유진이 산 거 때문에 회의팀 매수를 막지 마라고'
//  (화면: '리스크팀 ⏳ 비트코인 눌림 가격에 왔지만 막혔어요: 이미 보유 중인 코인' — 유진 기술 길·데스크가 들고 있던 BTC)
//  → 회의 쪽 매수 길(⏳ 대기 작전 waitPre·recheck · 👔 조건 주문 amNo · ⏳ 승우 조건 acNo · 🔍 구조 매수)도 propose 처럼 코드 몫은 따로 · 회의 몫으로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const L = await import('../../app/js/lots.js');
const { amMethods } = await import('../../app/js/acemore.js');
const { acMethods } = await import('../../app/js/acecond.js');
const { waitsOf } = await import('../../app/js/srvhost.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const M = 'KRW-BTC';
function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, maxPositionPct: 10, waitKeep: false, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.waits = []; e.st.day.realized = 0; e.st.day.trades = 0; e.st.day.aiKRW = 0;
  e.st.positions = []; e.st.orderIntents = [];
  e.equity = () => 1e6;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { cashKRW: async () => 1e6, leftover: () => e.st.orderIntents || [], buy: async (st, m, krw, px) => { buys.push({ m, krw }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  Object.assign(e, amMethods, acMethods);
  return { e, said, buys };
}
const pos = o => ({ id: 'p' + Math.random().toString(36).slice(2, 8), market: M, name: '비트코인', qty: 0.0003, entry: 1e8, cost: 30000, stop: 99e6, target: 102e6, openedAt: Date.now() - 60e3, mode: 'live', scalp: true, auto: true, ...o });
const tk = o => pos({ via: 'tk:rsi', tk: { id: 'rsi' }, ...o });
const desk = o => pos({ via: 'desk', dk: { s: 1 }, ...o });
const meet = o => pos({ via: 'meet', ...o });
const wait = o => ({ market: M, name: '비트코인', entry: 1e8, kind: 'dip', atrPct: 1, ...o });

test('코드 몫 판정: 📐 유진 기술 길(tk:…)·🎯 데스크·🗜·🔥 하준은 코드 몫 · 회의·직접 주문은 아님 · heldOf 는 코드 몫을 안 셈', () => {
  for (const v of ['desk', 'tk:rsi', 'tk:combo', 'sqzh', 'hunt']) assert.ok(L.isCodeLot({ via: v, mode: 'live' }), v);
  for (const v of ['meet', 'wait', 'wbreak', 'timing', 'rescue', undefined]) assert.ok(!L.isCodeLot({ via: v, mode: 'live' }), String(v));
  assert.ok(!L.isCodeLot({ via: 'tk:rsi', mode: 'hand' }), '직접 주문은 몫 나누기 없음');
  assert.equal(L.lotWho({ via: 'tk:x' }), '유진'); assert.equal(L.lotWho({ via: 'desk' }), '유진'); assert.equal(L.lotWho({ via: 'hunt' }), '하준');
  const { e } = engine(); e.st.positions = [tk()];
  assert.equal(e.heldOf(M), undefined, '유진 기술 길 보유는 회의 보유(➕ 더 사기)가 아님');
  assert.equal(e.codeLotOf(M), e.st.positions[0]);
  assert.equal(e.lotCodeOnly(M), e.st.positions[0]);
  e.st.positions.push(meet()); assert.equal(e.lotCodeOnly(M), null, '회의 몫이 이미 있으면 아님');
  e.st.positions = [tk({ mode: 'dry' })]; assert.equal(e.lotCodeOnly(M), null, '다른 모드 보유가 섞이면 아님');
  e.cfg.mode = 'hand'; e.st.positions = [tk({ mode: 'hand' })]; assert.equal(e.lotCodeOnly(M), null);
});

test('⏳ 대기 작전: 유진이 든 코인도 막힘 없이 진행 · 말 한 번 · 표시는 이 작전의 동기 부분만', () => {
  for (const mk of [tk, desk]) {
    const { e, said } = engine();
    e.st.positions = [mk()];
    assert.equal(e.blockOrd(e.ph(), M), '이미 보유 중인 코인', '다른 길에서는 예전 그대로');
    const w = wait();
    assert.equal(e.waitPre(w, 1e8), null, said.join('\n'));
    assert.ok(said.some(s => s === 'GUARD: 🤝 비트코인: 유진 몫은 따로 · 회의 몫으로 삽니다'), said.join('\n'));
    assert.ok(!e.lotWW, '표시는 바로 지움');
    assert.equal(e.blockOrd(e.ph(), M), '이미 보유 중인 코인', '작전 밖 blockOrd 는 그대로');
    assert.equal(e.waitPre(w, 1e8), null);
    assert.equal(said.filter(s => s.includes('🤝')).length, 1, '같은 작전엔 말 한 번');
  }
});

test('⏳ recheck: 막힘 확인은 코드 몫을 빼고 지나감 (그 뒤는 예전 그대로 · 바쁘면 busy)', async () => {
  const { e, said } = engine();
  e.st.positions = [tk()]; e.busy = true;
  const p = e.recheck(wait(), 1e8);
  assert.ok(!e.lotWW, 'await 전에 표시를 지움 (회의가 도는 동안 다른 길은 예전 그대로)');
  assert.equal(await p, 'busy', said.join('\n'));
  assert.ok(!said.some(s => s.includes('이미 보유')), said.join('\n'));
  const { e: e2, said: s2 } = engine();
  e2.st.positions = [meet()]; e2.busy = true;
  assert.equal(await e2.recheck(wait(), 1e8), 'block', '회의 몫이 있으면 예전처럼 막힘');
  assert.ok(s2.some(s => s.includes('이미 보유 중인 코인')));
});

test('⏳ 회의 몫이 있으면(더 사기) · 코드 몫+회의 몫이면 예전 그대로 막힘', () => {
  for (const ps of [[meet()], [tk(), meet()], [desk(), meet()]]) {
    const { e, said } = engine();
    e.st.positions = ps;
    assert.equal(e.waitPre(wait(), 1e8), 'block', said.join('\n'));
    assert.ok(said.some(s => s.includes('이미 보유 중인 코인')), said.join('\n'));
    assert.ok(!said.some(s => s.includes('🤝')));
  }
});

test('⏳ 다른 막힘은 그대로: 오늘 매수 횟수 · 동시 보유 · 하루 손실 · 브레이커 · 새 매수 멈춤', () => {
  const cases = [
    [e => { e.cfg.maxTradesPerDay = 3; e.st.day.trades = 3; }, /한도|횟수|매수/],
    [e => { e.cfg.maxOpen = 2; e.st.positions.push(pos({ market: 'KRW-ETH', via: 'meet' }), pos({ market: 'KRW-XRP', via: 'meet' })); }, /보유/],
    [e => { e.st.day.realized = -1e6; }, /손실/],
    [e => { Object.defineProperty(e, 'brakeLevel', { value: 'stopped' }); }, /서킷 브레이커/],
    [e => { e.st.kill = true; }, /./],
  ];
  for (const [set, re] of cases) {
    const { e, said } = engine();
    e.st.positions = [tk()];
    set(e);
    const r = e.waitPre(wait(), 1e8);
    assert.equal(r, 'block', `${re}: ${said.join('\n')}`);
    assert.match(said.join('\n'), re);
    assert.ok(!said.some(s => s.includes('🤝')));
  }
  // 코드 몫은 오늘 매수 횟수에서 빼지 않음 (회의 몫도 +1): 한도 직전 1 남았으면 통과
  const { e } = engine(); e.cfg.maxTradesPerDay = 3; e.st.day.trades = 2; e.st.positions = [tk()];
  assert.equal(e.waitPre(wait(), 1e8), null);
});

test('한 코인 한도: 회의 몫 = 한도 − 코드 몫 (코드 몫이 둘이면 둘 다 뺌) · 남은 자리가 6,000원 아래면 안 삼', () => {
  const { e } = engine();
  const a = tk({ cost: 30000 }), b = desk({ cost: 50000 });
  e.st.positions = [a];
  assert.equal(e.lotCap(), 100000); assert.equal(e.lotRoom(a), 70000);
  e.st.positions = [a, b];
  assert.equal(e.lotRoom(a), 20000, '코드 몫 둘 다 뺌 (예전엔 하나만 빼 한도를 넘길 수 있었음)');
  const sz = { krw: 80000, stopPct: 1 };
  assert.equal(e.lotCapSz(sz, a, '비트코인', true), ''); assert.equal(sz.krw, 20000);
  e.st.positions = [tk({ cost: 96000 })];
  assert.equal(e.lotCapSz({ krw: 80000, stopPct: 1 }, e.st.positions[0], '비트코인', true), 'block');
});

test('⏳ 대기 작전 → propose: 코드 몫이 있으면 회의 몫으로 (크기 = 한도 − 코드 몫 · 코드 몫은 그대로)', async () => {
  const { e } = engine();
  const c = tk({ cost: 30000 }); e.st.positions = [c];
  let blk = null; const b0 = e.block.bind(e); e.block = (ph, m, skip, same, ...r) => { blk = { skip, same }; return b0(ph, m, skip, same, ...r); };
  const sz = { krw: 80000, stopPct: 1 };
  assert.equal(e.lotCapSz(sz, e.codeLotOf(M), '비트코인'), '');
  assert.equal(sz.krw, 70000);
  // propose 의 block 은 코드 몫을 skipPos, 오늘 매수는 +1 (sameTrade false)
  e.waitPre(wait(), 1e8); assert.equal(blk.skip, c); assert.equal(blk.same, false);
});

test('👔 조건 주문 amNo · ⏳ 승우 조건 acNo: 코드 몫만 있으면 통과 · 회의 몫·멈춤·막힘은 그대로', () => {
  const am = { m: M, w: { sp: 1 } }, ac = { m: M, n: '비트코인', px0: 1e8, sp: 1 };
  { const { e } = engine(); e.st.positions = [tk()]; assert.equal(e.amNo(am, 1e8, 0), ''); assert.equal(e.acNo(ac, 1e8), ''); }
  { const { e } = engine(); e.st.positions = [desk({ entry: 2e8 })]; assert.equal(e.amNo(am, 1e8, 0), '', '코드 몫이 손실 중이어도 회의 몫은 따로'); }
  { const { e } = engine(); e.st.positions = [tk(), meet()]; assert.equal(e.amNo(am, 1e8, 0), 'held'); assert.equal(e.acNo(ac, 1e8), 'held'); }
  { const { e } = engine(); e.st.positions = [meet({ entry: 2e8 })]; assert.equal(e.amNo(am, 1e8, 0), 'held', '회의 보유 손실 중 → 예전처럼'); assert.equal(e.acNo(ac, 1e8), 'held'); }
  { const { e } = engine(); e.st.positions = [tk()]; e.st.kill = true; assert.equal(e.amNo(am, 1e8, 0), 'kill'); assert.equal(e.acNo(ac, 1e8), 'kill'); }
  { const { e } = engine(); e.st.positions = [tk()]; Object.defineProperty(e, 'brakeLevel', { value: 'stopped' }); assert.equal(e.amNo(am, 1e8, 0), 'block'); assert.equal(e.acNo(ac, 1e8), 'block'); }
  { const { e } = engine(); e.st.positions = [tk()]; e.cfg.maxTradesPerDay = 1; e.st.day.trades = 1; assert.equal(e.amNo(am, 1e8, 0), 'block', '오늘 매수 횟수는 코드 몫이 있어도 그대로'); assert.equal(e.acNo(ac, 1e8), 'block'); }
  // 🟢 v228.x 조건 닿으면 그냥 삼(⚙ waitGo 기본 켬): 같은 코인 대기 작전·도는 주문은 막지 않음 (산 뒤 정리 · 도는 주문은 amGo 가 60초 다시) · 끄면 예전처럼 'wait'
  { const { e } = engine(); e.st.positions = [tk()]; e.st.waits = [wait()]; assert.equal(e.amNo(am, 1e8, 0), ''); assert.equal(e.acNo(ac, 1e8), ''); }
  { const { e } = engine(); e.st.positions = [tk()]; e.st.waits = [wait()]; e.cfg.waitGo = false; assert.equal(e.amNo(am, 1e8, 0), 'wait'); assert.equal(e.acNo(ac, 1e8), 'wait'); }
  { const { e } = engine(); e.st.positions = [tk()]; e.st.pending = { market: M }; e.cfg.waitGo = false; assert.equal(e.amNo(am, 1e8, 0), 'wait'); }
});

test('🔍 구조 매수 · 화면 대기 목록: 코드 몫만 있는 코인은 \'이미 보유\'로 안 막음 / 대기를 안 숨김', () => {
  assert.match(read('app/js/rescue.js'), /this\.st\.positions\.some\(p => p\.market === x\.m\) && !this\.lotCodeOnly\?\.\(x\.m\)\) return '이미 보유'/);
  const ws = [{ market: M, name: '비트코인', entry: 1e8, expiresAt: Date.now() + 600e3 }];
  assert.equal(waitsOf(ws, { held: [tk()].filter(p => !L.isCodeLot(p)) }).length, 1);
  assert.equal(waitsOf(ws, { held: [meet()] }).length, 0);
});

test('고정 파일은 그대로 (engine.js 끝 installSp · 대기 작전 blockOrd 줄 그대로)', () => {
  const src = read('app/js/engine.js');
  assert.ok(src.trimEnd().endsWith('installSp(Engine);'));
  assert.ok(src.includes("let block = ''; try { block = this.blockOrd(this.ph(), w.market); }"));
  assert.ok(src.includes('const block = this.blockOrd(ph, w.market);'));
  let d = '';
  try { d = execFileSync('git', ['diff', 'HEAD', '--', 'app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js'], { cwd: new URL('../../', import.meta.url), encoding: 'utf8' }); } catch { d = ''; }
  assert.equal(d, '', '고정 파일 안 바뀜');
});

test('한 코인 한도를 코드 몫이 거의 다 쓰면: 대기·조건 주문 모두 AI 재확인 전에 막음 (회의 몫 자리 없음)', () => {
  const { e, said } = engine();
  e.st.positions = [tk({ cost: 96000 })];
  assert.equal(e.waitPre(wait(), 1e8), 'block');
  assert.match(said.join('\n'), /회의 몫 자리가 없음/);
  assert.ok(!said.some(s => s.includes('회의 몫으로 삽니다')));
  assert.equal(e.amNo({ m: M, w: { sp: 1 } }, 1e8, 0), 'held');
  assert.equal(e.acNo({ m: M, n: '비트코인', px0: 1e8, sp: 1 }, 1e8), 'held');
});
