// 🔧 v183 A: 검사 결과 고침 — 🪟 두 창 보기만 · 회의 중 꺼진 관문 · 🤝 의견 갈림 ×0.5 대기 작전 · 🏆 막힘 · 끔에도 cut · 🤝 가점 구조 매수·gap · 🌏💸 날짜 닫기 쉼 · 합치기 · 칩 · 라벨
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const { DEFAULT_SETTINGS } = S;
const TN = await import('../../app/js/tourney.js');
const EG = await import('../../app/js/evgate.js');
const L = await import('../../app/js/levers.js');
const O = await import('../../app/js/owner.js');
const { waitBase } = await import('../../app/js/agents.js');
const { methods: rescueM } = await import('../../app/js/rescue.js');
const { methods: v175M } = await import('../../app/js/v175.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 엔진 (driftwait.test 와 같은 방식)
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  return { e, said };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const clean = () => { S.storeIssue.bigHold = ''; S.save('journal', []); };

// ── 1. 🪟 두 창 (ro): 보기만
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🪟 ro 창: 새 매수 막음 · 매도·빠른 감시 안 함 · 보유·일지를 폰에 안 씀 · 이어받으면 폰에서 다시 읽고 예전대로', async () => {
  clean();
  const { e, said } = await engine();
  assert.equal(e.block(e.ph(), 'KRW-AAA'), '', '한 창: 예전 그대로');
  S.save('state', { ...e.st, positions: [{ id: 'own', market: 'KRW-BBB', name: '비', qty: 1, entry: 100, cost: 100, stop: 90, target: 120, openedAt: Date.now(), mode: 'dry' }] }); // 주인 창이 쓴 보유
  S.storeIssue.bigHold = 'ro';
  try {
    assert.equal(S.roWatch(), true);
    assert.match(e.block(e.ph(), 'KRW-AAA'), /🪟 다른 창에서 매매 중/);
    assert.equal(await e.propose(res()), 'block');
    // 보유·일지 저장 안 함 (주인 창 값 그대로)
    const before = localStorage.getItem('pt.state');
    S.saveState({ ...e.st, positions: [] }); S.save('journal', [{ x: 1 }]);
    assert.equal(localStorage.getItem('pt.state'), before);
    assert.deepEqual(J.trades(), []);
    S.save('lastTick', 5); assert.equal(S.load('lastTick', 0), 5, '다른 작은 값은 그대로 씀');
    // 틱: 보기만 (보유를 주인 창 값으로 다시 읽음 · 회의·주문 없음)
    e.st.positions = [];
    await e.tick();
    assert.equal(e.st.positions[0]?.id, 'own');
    assert.ok(said.some(t => /🪟 다른 창이 매매 중 · 이 창은 보기만/.test(t)));
    // 매도도 안 함
    const pos = e.st.positions[0];
    await e.close(pos, 'stop', 80);
    assert.equal(e.st.positions.length, 1);
    assert.equal(await e.fastStop(), undefined);
    // 주인 창이 그사이 보유를 바꿈 → 이어받으면 폰에서 다시 읽음
    S.storeIssue.bigHold = '';
    S.saveState({ ...e.st, positions: [{ ...pos, id: 'new' }] });
    S.storeIssue.bigHold = '';
    e.st.positions = [];
    assert.equal(e.roTick(), false);
    assert.equal(e.st.positions[0]?.id, 'new');
    assert.ok(said.some(t => /이어받았어요/.test(t)));
    assert.equal(e.block(e.ph(), 'KRW-AAA'), '');
  } finally { S.storeIssue.bigHold = ''; }
  // 화면: 칩 · 막대 글
  assert.match(read('app/index.html'), /id="rochip"[^>]*hidden>🪟 다른 창이 매매 중 · 이 창은 보기만</);
  assert.match(read('app/js/main.js'), /roW \? '🪟 다른 창이 매매 중 · 이 창은 보기만/);
});
test('🪟 navigator.locks 가 없는 폰(예전 iOS): ro 가 안 됨 → 보유 그대로 저장 (예전 그대로)', async () => {
  S._resetBig();
  await S.ready({ factory: undefined, nav: {} });
  assert.notEqual(S.storeIssue.bigHold, 'ro');
  S.saveState({ ...S.state(), recapShown: 'x183' });
  assert.equal(JSON.parse(localStorage.getItem('pt.state')).recapShown, 'x183');
  S._resetBig();
});

// ── 2. 회의 중 관문이 꺼짐 → 안 삼 (×1 로 사지 않음)
test('🎯🏆🤝 회의 뒤 매수 직전에 관문이 실전으로 안 열려 있으면 그 길로 들어온 후보는 안 삼', async () => {
  clean();
  for (const [k, fn] of [['evIn', 'evLive'], ['cbIn', 'cnbLive']]) {
    const a = await engine(); a.e[fn] = () => false;
    assert.equal(await a.e.propose(res({ [k]: 1 })), 'block', k);
    assert.equal(a.e.st.positions.length, 0);
    assert.ok(a.said.some(t => /회의 중에 꺼지거나 닫힘/.test(t)), k);
    const b = await engine(); b.e[fn] = () => true;
    assert.equal(await b.e.propose(res({ [k]: 1 })), 'buy', k + ' 열려 있으면 그대로');
  }
  const p = await engine(); p.e.pickLive = () => false; p.e.evLive = () => false;
  assert.equal(await p.e.propose(res({ evIn: 1, pkIn: 1 })), 'block');
  assert.ok(p.said.some(t => /🏆 토너먼트/.test(t)));
  const q = await engine(); q.e.pickLive = () => true; q.e.evLive = () => false;
  assert.equal(await q.e.propose(res({ evIn: 1, pkIn: 1 })), 'buy', '🏆 로 들인 후보는 🎯 가 닫혀 있는 게 정상');
  // 보통 후보는 관문과 상관없이
  const n = await engine(); n.e.evLive = n.e.cnbLive = n.e.pickLive = () => false;
  assert.equal(await n.e.propose(res()), 'buy');
});

// ── 3. 🤝 의견 갈림 ×0.5 가 대기 작전에도
test('🤝 의견 갈림 조심 ×0.5: 대기 작전(waitBase)이 회의 줄의 cnD·cnK·parts 를 싣고, 작전으로 살 때도 ×0.5', async () => {
  clean();
  const out = { market: 'KRW-AAA', name: '에이', board: [{ market: 'KRW-AAA', total: 2.3, cnD: 3, cnK: 3, parts: { TARO: 1, NOVA: -1 } }], pick: { ticker: { price: 1000 } }, analysts: {}, need: 2 };
  const w = waitBase(out, 1000, 1004, 'GUARD', Date.now(), true);
  assert.equal(w.meetTotal, 2.3); assert.equal(w.cnD, 3); assert.equal(w.cnK, 3); assert.deepEqual(w.parts, { TARO: 1, NOVA: -1 });
  assert.equal(waitBase({ ...out, board: [{ market: 'KRW-AAA', total: 2.3 }] }, 1000, 1004, 'GUARD', Date.now(), true).cnD, undefined, '갈림 값이 없으면 안 실음');
  // 작전 채움 res (보드 없음 · meetTotal + cnD)
  const a = await engine(); a.e.splitOn = () => true;
  assert.equal(await a.e.propose(res({ via: 'wait', meetTotal: 2.3, cnD: 3, cnK: 3 })), 'buy');
  assert.ok(a.said.some(t => /🤝 분석 직원 의견 갈림 높음 \(3\/6 산다\) ×0\.5/.test(t)), a.said.join('\n'));
  const b = await engine(); b.e.splitOn = () => true;
  await b.e.propose(res({ via: 'wait', meetTotal: 2.3 }));
  assert.ok(!b.said.some(t => /의견 갈림/.test(t)), '갈림 값 없음 → 예전 그대로');
  // 엔진 작전 채움 res 가 싣는지 (소스)
  assert.match(read('app/js/engine.js'), /\.\.\.\(Number\.isFinite\(w\.cnD\) \? \{ cnD: w\.cnD, cnK: w\.cnK \} : \{\}\), \.\.\.\(w\.parts \? \{ parts: w\.parts \} : \{\}\)/);
});

// ── 4. 🏆 pickBoard 막힘 · 🎯 실전이면 안 부름
test('🏆 pickBoard: blk 이면 null · 🎯 관문이 실전으로 열려 있으면 (evBoard 가 null 이어도) 회의가 안 부름', () => {
  const board = [{ market: 'KRW-A', total: 1.8, cn: 0.3, cnK: 5 }, { market: 'KRW-B', total: 2.5, cn: -0.1, cnK: 2 }];
  const st = { g: { open: true, full: true, mode: 'auto', w: 'cons' } };
  const ok = TN.pickBoard({ tourney: 'auto' }, board, { need: 2, st });
  assert.ok(ok, '막힘이 없으면 예전 그대로');
  assert.equal(TN.pickBoard({ tourney: 'auto' }, board, { need: 2, st: { g: { ...st.g, blk: 1 } } }), null);
  assert.match(read('app/js/agents.js'), /const pg = evg\?\.open \|\| ctx\.evLive \? null :/);
  assert.match(read('app/js/engine.js'), /evLive: \(\(\) => \{ try \{ return !!this\.evLive\?\.\(\); \}/);
  // pickGateFor: 🎯 실전이면 evg 가 없어도 null
  S.save('tnState', st); S.save('evGate', { g: { open: true, full: true, mode: 'auto' } });
  const me = { cfg: { tourney: 'auto', evGate: 'auto' } };
  assert.equal(TN.methods.pickGateFor.call(me)(board, 'risk_on', 2, 2, null), null);
  S.save('evGate', {});
  assert.ok(TN.methods.pickGateFor.call(me)(board, 'risk_on', 2, 2, null));
  assert.equal(TN.methods.pickLive.call(me), true);
  S.save('tnState', { g: { ...st.g, blk: 1 } }); assert.equal(TN.methods.pickLive.call(me), false);
  S.save('tnState', {});
});

// ── 5. 끔에도 cut 유지 (🎯 · 🏆 · 🤝 갈림)
test('⚙ 끔: 🎯 관문 · 🏆 토너먼트 · 🤝 의견 갈림의 cut 은 남김 (옛 날짜로 바로 다시 열리지 않게)', () => {
  S.save('evGate', { g: { open: false, up: 1, cut: '2026-12-10', seen: '2026-12-19' }, last: '2026-12-20', chk: '2026-12-21', v: 1 });
  EG.evTick({ evGate: 'off' }, Date.parse('2026-12-21T03:00:00Z'), { list: [] });
  assert.deepEqual(EG.evState().g, { cut: '2026-12-10' });
  S.save('evGate', { g: { open: true, up: 0 } }); EG.evTick({ evGate: 'off' }, Date.now(), { list: [] });
  assert.deepEqual(EG.evState().g, {}, 'cut 이 없으면 예전처럼 빈 값');
  S.save('cnModel', { at: Date.now(), none: true });
  S.save('tnState', { g: { open: true, cut: '2026-12-05', w: 'cons' }, sp: { on: true, cut: '2026-12-06' }, last: '2026-12-20', chk: '2026-12-21', v: 1 });
  TN.tnTick({ tourney: 'off', consensusSplit: 'off' }, Date.now(), { list: [] });
  assert.deepEqual(TN.tnState().g, { cut: '2026-12-05' }); assert.deepEqual(TN.tnState().sp, { cut: '2026-12-06' });
  S.save('tnState', { g: { up: 1, cut: '2026-12-05' }, sp: { up: 1, cut: '2026-12-06' }, last: '2026-12-20', chk: '2026-12-21', v: 1 });
  TN.tnTick({ tourney: 'off', consensusSplit: 'auto' }, Date.now(), { list: [] });
  assert.deepEqual(TN.tnState().g, { cut: '2026-12-05' });
  S.save('tnState', { g: { up: 1 }, sp: { up: 1, cut: '2026-12-06' }, last: '2026-12-20', chk: '2026-12-21', v: 1 });
  TN.tnTick({ tourney: 'auto', consensusSplit: 'off' }, Date.now(), { list: [] });
  assert.deepEqual(TN.tnState().sp, { cut: '2026-12-06' });
  S.save('tnState', {}); S.save('evGate', {});
});

// ── 6. 🤝 가점 후보: 구조 매수 막기 · gap 은 원래 합계 · cbA 표시
test('🤝 합의 가점 후보: 🔍 구조 매수는 회의 몫으로 막음 · 줄에 cbA 실음', () => {
  const me = { cfg: { ...DEFAULT_SETTINGS, rescueBuy: 'auto', mode: 'dry', style: 'scalp' }, autoOn: true, st: { positions: [], waits: [] } };
  const st = { mode: 'live', rv: 1, buys: [] };
  const x = { m: 'KRW-A', rs: { v: 1, rv: 1 }, sp: 0.7, tp: 1.2, total: 1.97, need: 2 };
  assert.equal(rescueM.rescueNo.call(me, x, st), '');
  assert.equal(rescueM.rescueNo.call(me, { ...x, cbA: 1 }, st), '🤝 합의 가점 후보 (회의 몫)');
  assert.match(read('app/js/rescue.js'), /\.\.\.\(row\.cbA \? \{ cbA: 1 \} : \{\}\)/);
});
test('🤝 가점으로 산 거래: 복기 gap 은 원래 합계(cbT) − 기준 · pending · 보유 · 거래에 cbA', async () => {
  clean();
  const a = await engine(); a.e.cnbLive = () => true;
  const board = [{ market: 'KRW-AAA', total: 2.27, cbA: 1, cbT: 1.97, cbn: 1 }];
  assert.equal(await a.e.propose(res({ cbIn: 1, board })), 'buy');
  const p = a.e.st.positions[0];
  assert.equal(p.gap, -0.03); assert.equal(p.cbA, 1);
  await a.e.close(p, 'target', 1010);
  const t = J.trades().at(-1); assert.equal(t.cbA, 1); assert.equal(t.gap, -0.03);
  const b = await engine();
  await b.e.propose(res({ board: [{ market: 'KRW-AAA', total: 2.27 }] }));
  assert.equal(b.e.st.positions[0].gap, 0.27); assert.equal(b.e.st.positions[0].cbA, undefined, '보통 후보는 예전 그대로');
});
test('🔧 v190 📊 차트 특징 조정으로 넘은 거래: 복기 gap 은 조정 전 합계 − 기준', async () => {
  clean();
  const a = await engine();
  await a.e.propose(res({ board: [{ market: 'KRW-AAA', total: 2.27, cfA: 0.3 }] }));
  assert.equal(a.e.st.positions[0].gap, -0.03);
  clean();
  const b = await engine(); b.e.cnbLive = () => true;
  await b.e.propose(res({ cbIn: 1, board: [{ market: 'KRW-AAA', total: 2.57, cbA: 1, cbT: 2.27, cbn: 1, cfA: 0.3 }] }));
  assert.equal(b.e.st.positions[0].gap, -0.03, '가점 · 차트 특징 둘 다 뺌');
});

// ── 7. 🌏 · 💸 날짜 닫기: 큰 저장소를 못 연 동안 쉼
test('🌏💸 v175Tick: 큰 저장소를 못 연 동안·예측 기록이 깨진 동안은 김프·비용 문턱 날짜를 안 닫음 (✖ 조합은 계속)', () => {
  const day = '2026-12-17';
  S.save('kimp175', { last: day, days: [] }); S.save('feeLearn175', { last: day, days: [], cv: 2 });
  const me = { cfg: { ...DEFAULT_SETTINGS }, ui: { say() {} }, log() {} };
  for (const hold of [() => { S.storeIssue.bigHold = 'ls'; }, () => { S.storeIssue.bigHold = ''; S.storeIssue.bad.preds = { at: 1, why: 'x' }; }]) {
    hold();
    try { v175M.v175Tick.call(me, Date.parse('2026-12-21T03:00:00Z'), true); } finally { S.storeIssue.bigHold = ''; delete S.storeIssue.bad.preds; }
    assert.equal(S.load('kimp175', {}).last, day); assert.equal(S.load('feeLearn175', {}).last, day);
  }
  v175M.v175Tick.call(me, Date.parse('2026-12-21T03:00:00Z'), true);
  assert.notEqual(S.load('kimp175', {}).last, day, '풀리면 예전대로 닫음');
});

// ── 8. 합치기 (큰 저장소 ↔ 폰 저장소)
test('🧩 mergeRaw: 목록 아닌 기록은 칸마다 합침 · 시각+코인(+보유 id) 줄은 채점된 값으로 한 줄', () => {
  assert.equal(S.mergeRaw('iftrail', '{"KRW-BTC":[1]}', '{"KRW-ETH":[2]}'), '{"KRW-BTC":[1],"KRW-ETH":[2]}');
  assert.equal(S.mergeRaw('iftrail', '{"KRW-BTC":[1]}', '{"KRW-BTC":[3]}'), '{"KRW-BTC":[3]}', '같은 칸은 폰 것');
  assert.equal(S.mergeRaw('iftrail', '{"KRW-BTC":[1]}', '{"KRW-BTC":[3]}', true), '{"KRW-BTC":[1]}', 'keepA 면 큰 저장소 것');
  assert.equal(S.mergeRaw('iftrail', '{"a":1}', '{"a":1}'), '{"a":1}');
  const at = '2026-12-20T01:00:00.000Z';
  const sc = JSON.parse(S.mergeRaw('simcal', JSON.stringify([{ at, market: 'KRW-A', ret30: null }]), JSON.stringify([{ at, market: 'KRW-A', ret30: 0.4 }])));
  assert.deepEqual(sc, [{ at, market: 'KRW-A', ret30: 0.4 }]);
  const sm = JSON.parse(S.mergeRaw('sellmeets', JSON.stringify([{ at, market: 'KRW-A', pid: 'p1', ret20: null }, { at, market: 'KRW-A', pid: 'p2', ret20: null }]), JSON.stringify([{ at, market: 'KRW-A', pid: 'p1', ret20: 1.1 }])));
  assert.deepEqual(sm.map(x => x.ret20), [1.1, null], '보유 id 가 다르면 다른 줄');
  const th = JSON.parse(S.mergeRaw('themeLog', JSON.stringify([{ at: 5, m: 'KRW-A', r: null }]), JSON.stringify([{ at: 5, m: 'KRW-A', r: 1 }])));
  assert.equal(th.length, 1); assert.equal(th[0].r, 1);
  assert.equal(S.rowId({ src: 'TEAM', at: 1, market: 'M' }).startsWith('p'), true, '예측 줄은 예전 그대로');
  assert.equal(S.rowId({ id: 7, m: 'X' }).startsWith('i'), true);
  assert.equal(S.rowId({ at: 1, eq: 2 }).startsWith('j'), true, '코인 없는 줄은 글자 그대로');
});

// ── 9. 🏆 현황판 '막힘' · 접힌 카드 칩
test('📋 🏆 줄: 켜졌지만 🎯 관문에 막혔거나 🎯 에 맡겼는데 관문이 닫혔으면 "막힘" (켜짐 아님)', () => {
  S.save('evGate', {});
  S.save('tnState', { g: { open: true, w: 'hedge', full: true, blk: 1, mode: 'auto' } });
  let r = L.leverRows({ tourney: 'auto' }).find(x => x.key === 'tourney');
  assert.equal(r.state, 'blk'); assert.equal(L.STATE_KO[r.state], '막힘'); assert.match(r.sub, /🎯 관문이 열려 쉼/);
  S.save('tnState', { g: { open: true, w: 'ev', full: true, mode: 'auto' } });
  r = L.leverRows({ tourney: 'auto' }).find(x => x.key === 'tourney');
  assert.equal(r.state, 'blk'); assert.match(r.sub, /관문 닫힘/);
  S.save('evGate', { g: { open: true, full: true, mode: 'auto' } });
  r = L.leverRows({ tourney: 'auto', evGate: 'auto' }).find(x => x.key === 'tourney');
  assert.equal(r.state, 'open', '🎯 가 열려 있으면 맡긴 게 정상');
  S.save('tnState', { g: { open: true, w: 'hedge', full: true, mode: 'auto' } }); S.save('evGate', {});
  assert.equal(L.leverRows({ tourney: 'auto' }).find(x => x.key === 'tourney').state, 'open');
  const sum = L.leverSummary([{ kind: 'buy-more', state: 'blk', fam: true, mode: 'auto' }]); assert.equal(sum.wait, 1);
  S.save('tnState', { g: { open: true, w: 'hedge', full: true, blk: 1, mode: 'auto' } });
  assert.match(TN.tnKit({ tourney: 'auto' })[0], /막힘/);
  S.save('tnState', {});
  assert.equal(O.FOLD_KIT.evcard, 'evgate'); assert.equal(O.FOLD_KIT.tncard, 'tourney');
  assert.match(read('app/js/kit.js'), /add\('tourney', '🏆 알고리즘 토너먼트', \(\) => tnKit\(c\)\)/);
});

// ── 10. 칩 다시 계산: 읽은 기록만 · 라벨
test('⚡ 칩 다시 계산 기준: 칩이 읽은 기록의 저장 횟수만 (lastTick·보유 저장엔 그대로) · 이름을 모르면 예전처럼', () => {
  const cfg = {}, ctx = { today: 'd' }, now = Date.parse('2026-12-21T00:00:10Z');
  const [v, keys] = S.readKeys(() => { S.load('preds', []); S.load('journal', []); return 1; });
  assert.equal(v, 1); assert.deepEqual([...keys].sort(), ['journal', 'preds']);
  const s1 = O.chipSig(cfg, ctx, now, keys);
  S.save('lastTick', Date.now()); S.saveState(S.state());
  assert.equal(O.chipSig(cfg, ctx, now, keys), s1, '엔진 틱 저장엔 안 바뀜');
  S.save('preds', S.load('preds', []));
  assert.notEqual(O.chipSig(cfg, ctx, now, keys), s1, '읽은 기록이 바뀌면 다시');
  const s2 = O.chipSig(cfg, ctx, now); S.save('lastTick', 1); assert.notEqual(O.chipSig(cfg, ctx, now), s2, '이름 모름 → 예전처럼 전체');
  assert.match(read('app/js/owner.js'), /S\.readKeys\(\(\) => kitRows\(engine\.cfg, kctx\)\)/);
});
test('⚡ 기록 탭·직원 카드·이때 샀다면: 예측 기록을 한 번만 / 바뀐 때만 풂 · 🎯 evTick 은 필요할 때만 읽음', () => {
  const m = read('app/js/main.js'), d = read('app/js/dash.js'), g = read('app/js/evgate.js');
  assert.match(m, /function renderRecord\(\) \{ return S\.shared\(renderRecord0\); \}/);
  assert.match(m, /S\.keyVer\('preds'\); if \(v !== crewLvVer \|\| !crewLv\)/);
  assert.match(d, /ifBoughtRows\(\{ preds: predsNow\(\),/);
  assert.match(g, /const L = \(\) => list \|\| \(list = preds\(\)\);/);
});
test('🏷 큰 저장소 기록 이름: 모든 IDB_KEYS 에 한글 이름 (🤝 합의 가점 하루 요약)', () => {
  for (const k of S.IDB_KEYS) assert.ok(S.GUARD_LABEL[k], k);
  assert.equal(S.GUARD_LABEL.cnbDaily, '🤝 합의 가점 하루 요약');
});
test('📦 서비스 워커 pt-v198 · README v183', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.284';$/m);
  assert.match(read('app/README.md'), /## 🔧 v183 버그 고침/);
});
