// v228.268 😴 유진: 손절한 코인 30분 쉼 되살림 (상시 가동이어도)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), T = await import('../../app/js/techrun.js'); const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), NOW = Date.now(), ago = m => new Date(NOW - m * 60e3).toISOString();
const J = (min, o = {}) => { mem.clear(); S.save('journal', [{ via: 'tk:st', market: 'KRW-A', pct: -0.6, why: 'stop', mode: 'live', at: ago(min), ...o }]); };
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19), bars = Array.from({ length: 40 }, (_, i) => ({ t: kst(Math.floor(NOW / 60e3) * 60e3 - (40 - i) * 60e3), o: 100, h: 100, l: 100, c: 100, v: 1 }));
const ob = { at: NOW, sp: 0.05, bid: 100, ask: 100.05, bd: 1e9 }, no = (cfg = {}, id = 'st', m = 'KRW-A') => { const s = [], R = { ob: { 'KRW-A': ob, 'KRW-B': ob }, coinAt: {}, famAt: {}, why: {}, B: { 'KRW-A': { at: NOW, bars }, 'KRW-B': { at: NOW, bars } } }; return [T.tkNo({ cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', ...cfg }, st: { positions: [], day: {} }, prices: {} }, T.tkLoad(), R, { id, m }, NOW, s), s]; };
test('신호 관문: 손절 30분 안이면 막음 · 지나면·다른 코인·이익으로 판 것·시간 손절은 안 막음 · 끄면 6,000원', () => {
  J(5); assert.match(no()[0], /쉼/); assert.match(no({}, 'ema')[0], /쉼/, '다른 신호여도 같은 코인이면 쉼'); assert.equal(no({}, 'st', 'KRW-B')[0], ''); assert.deepEqual(no({ slRest: 'off' }), ['', ['cool']]);
  J(29); assert.match(no()[0], /쉼/); J(31); assert.deepEqual(no(), ['', []]); J(5, { pct: 0.3 }); assert.deepEqual(no(), ['', []]); J(5, { why: 'time' }); assert.deepEqual(no(), ['', []]);
  J(5); S.save('journal', [...S.load('journal', []), { via: 'tk:ema', market: 'KRW-A', pct: 0.1, why: 'target', mode: 'live', at: ago(2) }]); assert.match(no()[0], /쉼/, '뒤에 이익이 있어도 손절 30분은 지킴');
  mem.clear(); assert.deepEqual(no({}, 'wall'), ['', ['off']], '꺼 둔 신호는 그대로 6,000원');
});
function eng(cfg = {}) {
  const eq = 1e6, buys = [], e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { ...S.DEFAULT_SETTINGS, claudeKey: '', mode: 'live', style: 'scalp', protect: false, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'off', tkFlow55: 'on', yjBlack: 'on', ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 }); e.equity = () => eq; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => Array.from({ length: 20 }, (_, i) => ({ timestamp: Date.now() - i * 100, trade_price: 100, trade_volume: 1, ask_bid: i < 2 ? 'BID' : 'ASK' })) }; e.sspPlanBuy = () => null; e.makerPre = () => null; return { e, buys };
}
test('진짜 주문 길: 손절 뒤 30분은 주문 0건 · 지나면 삼 · 끄면 6,000원 · 유진 데스크·히스토그램·하준도 막음', async () => {
  const o = { m: 'KRW-A', name: 'A', px: 1000, stopPct: 0.8, targetPct: 1.5, sizeK: 0.5, scalp: false };
  for (const via of ['desk', 'hunt', 'sqzh']) { J(5); const x = eng(), r = await x.e.codeBuy({ ...o, via }, Date.now()); assert.match(r.no, /쉼/, via); assert.equal(x.buys.length, 0); }
  for (const via of ['tk:st']) { J(5); let x = eng(); const r = await x.e.codeBuy({ ...o, via }, Date.now()); assert.ok(r.no, via); assert.equal(x.buys.length, 0); J(5); x = eng({ slRest: 'off' }); const f = await x.e.codeBuy({ ...o, via }, Date.now()); assert.equal(x.buys[0], 6000, via + JSON.stringify(f)); J(40); x = eng(); const g = await x.e.codeBuy({ ...o, via }, Date.now()); assert.equal(x.buys.length, 1, via + JSON.stringify(g)); }
});
test('연결', () => { assert.equal(S.DEFAULT_SETTINGS.slRest, 'on'); for (const [f, r] of [['app/index.html', /<select name="slRest"><option value="on">/], ['app/js/main.js', /c\.slRest = f\.elements\.slRest/], ['app/js/settingsui.js', /slRest: \['proof'/], ['app/js/proofboard.js', /'slRest'/]]) assert.match(read(f), r, f); });
