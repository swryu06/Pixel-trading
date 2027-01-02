// v228.295 ⏱ 시간 손절도 매도 회의로 · ☁️ 켤 때마다 시완이 분석 중으로 보이던 것
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), O = await import('../../app/js/meetone.js'), K = await import('../../app/js/risk.js'), VW = await import('../../app/js/viewer.js'), { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const M = 60e3, tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const c1 = up => Array.from({ length: 21 }, (_, i) => { const c = 1000 + (up ? i * 0.3 : -i * 0.6); return { trade_price: c, opening_price: c - (up ? 0.2 : -0.3), high_price: c + 0.5, low_price: c - 0.5, candle_acc_trade_price: 1e6 }; }); // 오래된 봉 먼저
const book = up => [{ orderbook_units: Array.from({ length: 15 }, (_, i) => ({ ask_price: 1001 + i, bid_price: 1000 - i, ask_size: up ? 10 : 90, bid_size: up ? 30 : 8 })) }];
const mk = ({ up = true, fail = false, cfg = {} } = {}) => {
  O.moReset(); const sold = [], old = [], says = [], e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', style: 'scalp', meetCards: 'off', ...cfg }, st: { positions: [], day: {} }, prices: {}, btcHist: [], closing: new Set(), log() {}, save() {}, ui: { say: (w, t) => says.push([w, t]) },
    api: { candles: async () => { if (fail) throw new Error('끊김'); return c1(up); }, orderbook: async () => book(up) }, sellMeeting() {}, softWatch() {}, recheck() {}, async exitAct(p, why) { old.push(why); }, async sellOrAsk(p, why, px) { sold.push(why); this.st.positions = this.st.positions.filter(x => x !== p); } };
  O.moWrap(e); return { e, sold, old, says };
};
const P = (o = {}) => ({ id: 'a' + Math.random(), market: 'KRW-BTC', name: '비트코인', mode: 'live', via: 'tk:stoch', tk: { id: 'stoch', mm: 30 }, entry: 1000, qty: 6, cost: 6000, stop: 997, initStop: 997, target: 1007, openedAt: Date.now() - 31 * M, ...o });

test('유진 시간 손절: 바로 안 팔고 회의 → 유지면 5분만 더 → 그때는 팖', async () => {
  const x = mk(), p = P(); x.e.st.positions = [p]; assert.equal(K.checkExit(p, 1000.5, { phase: 'trade' }, x.e.cfg), 'time');
  await x.e.exitAct(p, 'time', 1000.5); await tick(); assert.deepEqual([x.old, x.sold], [[], []]); assert.ok(p.tmU > Date.now() + 4 * M && p.tmU <= Date.now() + 5 * M); assert.ok(!(p.extendUntil > 0), '20분 점검 표시와 섞이지 않음'); assert.ok(p.stop >= 997); assert.ok(x.says.some(([, t]) => t.includes('시간 손절 차례')));
  const n = x.says.length; await x.e.exitAct(p, 'time', 1000.5); await tick(); assert.equal(x.says.length, n, '더 보는 동안 또 안 엶'); assert.deepEqual(x.sold, []);
  p.tmU = Date.now() - 1; await x.e.exitAct(p, 'time', 1000.5); await tick(); assert.deepEqual([x.old, x.sold], [[], ['time']], '5분 뒤엔 팖 · 기록 이름은 시간 손절 그대로');
});
test('나쁘면 첫 회의에서 바로 팖 · 20분 점검 연장을 이미 쓴 보유도 시간 회의는 새로 봄', async () => {
  const x = mk({ up: false }), p = P({ via: 'meet', tk: null, scalp: true, ai: { ml: 1 } }); x.e.st.positions = [p]; x.e.btcHist = [[Date.now() - 280e3, 1000], [Date.now() - 5e3, 994]]; await x.e.exitAct(p, 'scalpmax', 988); await tick(); assert.deepEqual(x.sold, ['scalpmax']);
  const y = mk(), q = P({ via: 'meet', tk: null, scalp: true, ai: { ml: 1 }, extendUntil: Date.now() - 30 * M }); y.e.st.positions = [q]; await y.e.exitAct(q, 'scalpmax', 1000.5); await tick(); assert.deepEqual(y.sold, []); assert.ok(q.tmU > 0);
});
test('더 보는 동안 손절·목표가는 바로 · 스윙·직접 주문·반납 정리·예전 회의는 예전 길', async () => {
  const x = mk(), p = P({ tmU: Date.now() + M }); x.e.st.positions = [p];
  assert.equal(K.checkExit(p, 996, { phase: 'trade' }, x.e.cfg), 'stop'); await x.e.exitAct(p, 'stop', 996); await x.e.exitAct(p, 'time', 1008); await x.e.exitAct(p, 'cutoff', 1000); assert.deepEqual(x.old, ['stop', 'target', 'cutoff']);
  for (const o of [{ big4: { sw: 1 } }, { mode: 'hand' }]) { const y = mk(), q = P(o); y.e.st.positions = [q]; await y.e.exitAct(q, 'time', 1000); assert.deepEqual(y.old, ['time']); }
  const z = mk({ cfg: { meetOne: 'off' } }), r = P(); z.e.st.positions = [r]; await z.e.exitAct(r, 'time', 1000); assert.deepEqual(z.old, ['time']);
});
test('회의가 판결을 못 내면 규칙대로 팖 (영원히 들고 있지 않음) · 겹쳐 불러도 한 번만', async () => {
  const x = mk(), p = P(); x.e.st.positions = [p]; x.e.api.orderbook = () => { throw new Error('x'); }; await x.e.exitAct(p, 'time', 1000); await tick(); assert.deepEqual(x.sold, ['time']);
  const y = mk({ up: false }), q = P(); y.e.st.positions = [q]; q.tmU = Date.now() - 1; await Promise.all([1, 2, 3].map(() => y.e.exitAct(q, 'time', 999))); await tick(); assert.deepEqual(y.sold, ['time']);
  const now = Date.now(), z = mk(), w = P(); z.e.st.positions = [w]; z.e.sellOrAsk = async () => {}; w.tmU = now - 1; for (let i = 0; i < 3; i++) { assert.equal(O.timeMeet(z.e, w, 'time', 1000, now), true); await tick(); } assert.equal(O.timeMeet(z.e, w, 'time', 1000, now), false, '세 번 안 되면 예전 길');
});
const rig = F => { const ev = [], ui = { say: (...a) => ev.push(['say', ...a]), busy: (...a) => ev.push(['busy', ...a]), stage: (n, s) => ev.push(['stage', n, s]), fx() {}, alert() {} }, ls = memLS(), engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, api: null, reload() {} };
  return { ev, v: VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true, onLeave() {} }) }; };
test('☁️ 옛 사진·오래된 회의는 분석 중으로 안 봄 · 진짜 회의는 그대로 · 지난 회의 장면은 다시 안 틂', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; const { v, ev } = rig(F);
  try {
    v.enter('s1'); assert.ok(await until(() => v.V.M.run?.on === true)); const t = Date.now(), snap = (o, x = {}) => { ev.length = 0; v.frame({ t: 'snap', at: t, d: { office: { stage: { n: '시장 스캔', s: 0 }, busy: ['SIM'], ...o }, mode: { on: true, sid: 's1' }, ...x } }); return ev.filter(e => e[0] === 'stage' || e[2] === true); };
    assert.deepEqual(snap({ meet: { on: true, id: t - 5e3 } }, { down: 'srv-page' }), [['stage', '', -1]]); assert.deepEqual(snap({ meet: { on: true, id: t - 10 * M } }), [['stage', '', -1]]); assert.deepEqual(snap({ meet: null }), [['stage', '', -1]]);
    assert.deepEqual(snap({ meet: { on: true, id: t - 5e3 } }), [['stage', '시장 스캔', 0], ['busy', 'SIM', true]]);
    ev.length = 0; const u = (f, ...a) => ({ t: 'ui', at: t - 9e3, d: { f, a } }); await v.backlog({ mode: 'short', play: [u('stage', '시장 스캔', 0), u('busy', 'SIM', true), u('say', 'ACE', '끝'), u('busy', 'SIM', false), u('stage', '', -1)], live: [] });
    assert.deepEqual(ev, [['stage', '', -1], ['busy', 'SIM', false], ['say', 'ACE', '끝']]);
  } finally { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); }
});
