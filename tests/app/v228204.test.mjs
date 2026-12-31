// 🛟 v228.204 유진 안전 보완
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), G = await import('../../app/js/yjguard.js'), T = await import('../../app/js/techrun.js'), L = await import('../../app/js/techlanes.js'), V = await import('../../app/js/viewdata.js');
const NOW = Date.now(), MIN = 60e3, C = S.DEFAULT_SETTINGS;
const eng = (o = {}) => ({ cfg: { ...C, mode: 'live' }, st: { positions: [], day: {} }, prices: {}, ...o });
const rt = () => ({ ...T.tkRt(), ob: { 'KRW-A': { bid: 100, ask: 100.05, sp: 0.05, at: NOW } } });
const no = (id, e = eng(), R = rt()) => T.tkNo(e, T.tkLoad(), R, { id, m: 'KRW-A' }, NOW);
const setTrades = a => { mem.set('pt.journal', JSON.stringify(a)); };
test('🛟 ① 신호 5개만 안 삼 · 나머지 16개 그대로 · 끄면 예전', () => {
  assert.deepEqual(L.TECH.filter(t => /꺼 둔 신호/.test(no(t.id))).map(t => t.id).sort(), ['adx', 'bb', 'hh', 'stoch', 'wall']);
  for (const id of ['st', 'vwap', 'box', 'vp', 'flow', 'macd']) assert.equal(no(id), '', id);
  assert.equal(no('adx', eng({ cfg: { ...C, tkOffSig: 'off' } })), '');
});
test('🛟 ② 쿨다운: 메모리가 비어도(다시 켜짐) 일지에서 30분 · 지나면 풀림 · 다른 코인·다른 길·익절은 안 셈', () => {
  const t = (o = {}) => ({ market: 'KRW-A', via: 'tk:ema', why: 'stop', at: new Date(NOW - 10 * MIN).toISOString(), ...o }), f = a => G.coolFrom(a, 'KRW-A', NOW, 30 * MIN);
  assert.equal(f([t()]), Date.parse(t().at) + 30 * MIN); assert.equal(f([t({ at: new Date(NOW - 31 * MIN).toISOString() })]), 0);
  for (const o of [{ market: 'KRW-B' }, { via: 'grid' }, { why: 'target' }, { at: 'x' }]) assert.equal(f([t(o)]), 0);
  assert.ok(f([t(), t({ why: 'target' })]) > NOW, '뒤에 익절이 있어도'); assert.equal(f(null), 0);
  assert.match(L.tkGuardNo({ id: 'st', m: 'KRW-A', now: NOW, coinAt: G.coolAt({}, [t()], 'KRW-A', NOW, 30 * MIN) }), /손절 뒤 30분 쉼/);
  assert.equal(G.coolAt({ 'KRW-A': NOW + 5e3 }, [], 'KRW-A', NOW, 1)['KRW-A'], NOW + 5e3, '메모리 쪽도 그대로');
});
test('🛟 ② 실제 일지 저장값으로 tkNo 까지', () => {
  setTrades([{ market: 'KRW-A', via: 'tk:ema', why: 'stop', pct: -1, pnl: -10, mode: 'live', at: new Date(NOW - 10 * MIN).toISOString() }]);
  assert.match(no('st'), /손절 뒤 30분 쉼/); setTrades([]);
});
test('🛟 ③ 최근 1시간 순위 · 자정에 0부터 · 자료 20분 모자라면 예전 · 끄면 예전', () => {
  const P = Array.from({ length: 70 }, (_, i) => ({ at: NOW - (69 - i) * MIN, acc: { 'KRW-OLD': 1e12 + i * 1e3, 'KRW-HOT': i * 1e6 } }));
  const h = G.hourVal(P, NOW); assert.ok(h['KRW-HOT'] > h['KRW-OLD']); assert.ok(h['KRW-HOT'] >= 60e6 && h['KRW-HOT'] <= 62e6);
  const Z = [0, 10, 20, 30].map((k, i) => ({ at: NOW - (30 - k) * MIN, acc: { 'KRW-A': [900, 1000, 50, 80][i] } })); assert.equal(G.hourVal(Z, NOW)['KRW-A'], 180);
  const last = P.at(-1).acc; assert.equal(G.rotAcc(C, P.slice(-10), last, NOW), last); assert.equal(G.rotAcc({ tkRot: 'day' }, P, last, NOW), last); assert.equal(G.rotAcc(C, null, last, NOW), last);
});
test('🛟 ④ 체결 비율은 적기만 · 실패해도 조용 · 위아래로 나눔', async () => {
  const k = (b, v, ago = 5e3) => ({ timestamp: NOW - ago, trade_price: 100, trade_volume: v, ask_bid: b ? 'BID' : 'ASK' });
  assert.equal(G.buyShare([k(1, 6), k(0, 1), k(0, 1), k(0, 1), k(0, 1), k(0, 99, 70e3)], NOW), 60); assert.equal(G.buyShare([k(1, 1)], NOW), null);
  await G.flowProbe({ api: { ticks: async () => [1, 1, 1, 1, 0].map(b => k(b, 1)) } }, 'KRW-A', NOW).mark('p1'); assert.deepEqual(G.flowRows(), [['p1', 80]]);
  await G.flowProbe({ api: { ticks: async () => { throw new Error('429'); } } }, 'KRW-A', NOW).mark('p2'); assert.equal(G.flowProbe({}, 'KRW-A').mark('p3'), null); assert.equal(G.flowRows().length, 1);
  const s = G.flowStat([['p1', 80], ['p2', 40], ['zz', 90]], [{ pid: 'p1', pct: 0.5 }, { pid: 'p2', pct: -0.3 }]); assert.deepEqual([s.hi.n, s.hi.w, s.lo.n, s.lo.w], [1, 1, 1, 0]);
  assert.equal(V.viewOk('yjFlowF'), true); assert.ok(!/NaN|undefined/.test(G.ygCard2(C, [{ pid: 'p1', pct: 0.5 }])));
});
test('🛟 ⑤ BTC 급락 시작 때 한 번 · 유진 보유만 · 올리기만 · 나머지 반 안 삼', () => {
  const p = (o = {}) => ({ id: 'x', market: 'KRW-A', via: 'tk:st', stop: 99, entry: 100, tk: {}, ...o });
  const a = p(), d = p({ via: 'desk', dk: {}, tk: undefined }), g = p({ via: 'grid' }), m = p({ mode: 'hand' }), low = p({ stop: 101 }), z = p({ scalp: true });
  const e = { cfg: { ...C }, st: { positions: [a, d, g, m, low, z] }, polls: [{ px: { 'KRW-A': 100 } }], n: 0, said: [], save() { this.n++; }, ui: { say: (w, t) => e.said.push(t) }, btcWatch(c) { this.btcCrash = c; return 7; } };
  assert.equal(G.ygInstall2(e), true); assert.equal(G.ygInstall2(e), false, '두 번 안 붙음');
  e.btcWatch(false); assert.equal(a.stop, 99); assert.equal(e.btcWatch(true), 7);
  assert.equal(a.stop, 99.5); assert.equal(d.stop, 99.5); assert.equal(a.tk.adNo, 1); assert.deepEqual([g.stop, m.stop, low.stop, z.stop], [99, 99, 101, 99]); assert.equal(e.n, 1); assert.equal(e.said.length, 1);
  e.btcWatch(true); e.btcWatch(false); e.btcWatch(true); assert.equal(a.stop, 99.5, '보유마다 한 번');
  const b = p(); e.st.positions = [b]; e.cfg.tkBtcTight = 'off'; e.btcWatch(false); e.btcWatch(true); assert.equal(b.stop, 99);
});
