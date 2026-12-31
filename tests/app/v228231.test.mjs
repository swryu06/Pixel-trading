// 🌙📈 v228.231 유진 새벽 새 매수 6,000원 (안 막음) · 추적 스탑 −0.3% 연습 · 이상치 빼기 · 저항선 크기 차등 보류
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const S = await import('../../app/js/store.js'), G = await import('../../app/js/yjguard.js'), Q = await import('../../app/js/yjquit.js'), Z = await import('../../app/js/zlab.js'), TR = await import('../../app/js/techrun.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const D0 = Math.floor((Date.now() + 9 * 3600e3) / 864e5) * 864e5 - 9 * 3600e3, kst = (h, m = 0, s = 0) => D0 + ((h * 60 + m) * 60 + s) * 1e3;
function engine(cfg = {}, eq = 1e6) {
  const buys = [], e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'on', ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => eq; e.block = () => ''; e.codeNo = () => ''; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px, x) => { buys.push({ krw, x }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => [] }; e.sspPlanBuy = () => null; e.makerPre = () => null;
  return { e, buys };
}
const tkO = (o = {}) => ({ m: 'KRW-A', name: 'A', px: 1000, stopPct: 0.8, targetPct: 1.5, via: 'tk:st', yf: 1, sizeK: 0.5, scalp: false, splitX: 2, extra: f => ({ tk: { id: 'st', v: 'B', k: 2 * f.cost } }), ...o });

test('🌙 0:00~2:59 유진 세 길만 · 하준·회의·끔은 평소대로 · 막는 길(codeNo)엔 없음', () => {
  const on = { yjNight: 'on' };
  for (const v of ['tk:st', 'desk', 'sqzh']) { for (const t of [kst(0), kst(2, 59, 59)]) assert.equal(G.nightSmall(on, v, t), true); for (const t of [kst(3), kst(23, 59, 59)]) assert.equal(G.nightSmall(on, v, t), false); assert.equal(G.nightSmall({ yjNight: 'off' }, v, kst(1)), false); }
  for (const v of ['hunt', 'meet', null, 'reentry', 'grid']) assert.equal(G.nightSmall(on, v, kst(1)), false);
  assert.equal(S.DEFAULT_SETTINGS.yjNight, 'on'); const src = read('app/js/codebuy.js'); assert.doesNotMatch(src.slice(src.indexOf('  codeNo(m'), src.indexOf('async codeBuy(')), /nightSmall/);
});
test('🌙 실제 매수: 새벽 6,000원 · 나머지 반 안 삼 (결과 모르는 매수에도) · 낮·끔·하준은 그대로 · 매수는 늘 됨', async () => {
  let { e, buys } = engine(); let r = await e.codeBuy(tkO(), kst(1)); assert.ok(r.pos, JSON.stringify(r)); assert.equal(buys[0].krw, 6000); assert.equal(r.pos.tk.adNo, 1); assert.equal(buys[0].x.x.tk.adNo, 1); assert.equal(TR.tkAddNo(r.pos, 1002, null), 'skip');
  ({ e, buys } = engine()); r = await e.codeBuy(tkO(), kst(4)); assert.ok(buys[0].krw > 6000, String(buys[0].krw)); assert.equal(r.pos.tk.adNo, undefined);
  ({ e, buys } = engine({ yjNight: 'off' })); await e.codeBuy(tkO(), kst(1)); assert.ok(buys[0].krw > 6000);
  ({ e, buys } = engine()); r = await e.codeBuy(tkO({ via: 'hunt', splitX: 0, extra: {} }), kst(1)); assert.ok(buys[0]?.krw > 6000, JSON.stringify(r));
  for (const via of ['desk', 'sqzh']) { ({ e, buys } = engine()); r = await e.codeBuy(tkO({ via, splitX: 0, extra: {}, lad: { d2: 0.2 } }), kst(2, 30)); assert.equal(buys[0]?.krw, 6000, via + JSON.stringify(r)); assert.equal(buys.length, 1); }
});
test('🌙 한도가 먼저: 한 코인 한도가 6,000원보다 작으면 그만큼만 · 5,000원대 계획은 한도 안에서 6,000원', async () => {
  let { e, buys } = engine({ maxPositionPct: 100 }, 5600); let r = await e.codeBuy(tkO({ splitX: 0, sizeK: 1 }), kst(1)); if (buys[0]) assert.ok(buys[0].krw <= 5600, String(buys[0].krw)); else assert.ok(r.no);
  ({ e, buys } = engine()); r = await e.codeBuy(tkO({ splitX: 0, sizeK: 0.055 }), kst(4)); const day = buys[0]?.krw; assert.ok(day >= 5000 && day < 6000, String(day));
  ({ e, buys } = engine()); await e.codeBuy(tkO({ splitX: 0, sizeK: 0.055 }), kst(1)); assert.equal(buys[0].krw, 6000);
});
const A = kst(10, 0, 30), bar = (i, o, h, l, c) => ({ at: kst(10) + i * 60e3, o, h, l, c, v: 1 }), N = (o = {}) => ({ a: A, c: kst(10, 5, 20), e: 100, tg: 1, mm: 10, w: 'target', ex: 0.6, x: 0.62, d: 0.52, ...o });
test('📈 추적 스탑: 60% 닿은 뒤 고점 −0.3% · 바닥 +0.15% · 시간 끝 · 못 간 거래·긴급 매도는 그대로 · 봉 모자라면 못 셈', () => {
  const T = (n, B) => Q.quTrail(n, B, 0.13), pre = [0, 1, 2, 3, 4].map(i => bar(i, 100, 100.1, 99.9, 100));
  const up = [...pre, bar(5, 100, 100.62, 100, 100.6), bar(6, 100.6, 101.5, 100.5, 101.4), bar(7, 101.4, 101.4, 101, 101)]; assert.equal(T(N(), up), 1.07, '고점 1.5 − 0.3 − 비용');
  assert.equal(T(N(), [...pre, bar(5, 100, 100.62, 100, 100.2), bar(6, 100.2, 100.2, 99, 99)]), 0.07, '틈으로 떨어지면 봉 시작값 아래로 · 방어선보다 좋게 안 셈');
  const flat = [...pre, ...[5, 6, 7, 8, 9, 10].map(i => bar(i, 100.6, 100.62, 100.55, 100.6))]; assert.equal(T(N(), flat), 0.47, '시간 끝'); assert.equal(T(N(), flat.slice(0, 8)), 'x');
  assert.equal(T(N({ w: 'stop', x: 0.2, ex: -0.5 }), up), null); assert.equal(T(N({ w: 'warning' }), up), null);
});
test('🧹 이상치: 제일 좋아진 2번(또는 2%)은 안 바뀐 것으로 · 못 센 거래는 뺌 · 화면', () => {
  const P = [{ d: 1, x: 7 }, { d: 1, x: 4 }, { d: 1, x: 1.2 }, { d: 1, x: 0.5 }], t = Q.quTrim(P); assert.equal(t.k, 2); assert.deepEqual(t.xs, [1, 1, 1.2, 0.5]);
  assert.equal(Q.quTrim(Array.from({ length: 300 }, () => ({ d: 0, x: 1 }))).k, 6); assert.equal(Q.quTrim([{ d: 1, x: 1 }]).k, 0);
  const n = ['a', 'b', 'c', 'd'].map(id => ({ id, d: 0.5 })), R = { a: [null, null, null, null, 5], b: [null, null, null, null, null], c: [null, null, null, null, 'x'], d: [null, null, null, null] };
  assert.deepEqual(Q.trPairs(n, R), [{ d: 0.5, x: 5, cut: 1 }, { d: 0.5, x: 0.5, cut: 0 }]); const h = Z.trailHtml(n, R); assert.match(h, /유진 거래 2번/); assert.match(h, /🧹 큰 것 1번 빼면/);
  const M = Z.zlabModel({ cfg: S.settings(), trades: [] }); assert.match(Z.zlabHtml(M), /추적 스탑/); const g = Z.zlabHtml(M, 'grave'); assert.match(g, /저항선 여유/); assert.doesNotMatch(g, /data-id="h4"/);
});
test('⏱ 예전 4칸 줄은 다시 셈 · 계획 시간이 끝난 뒤에 받음', async () => {
  mem.clear(); Q.quReset(); const n = { id: 'a', m: 'A', ...N({ mm: 30 }) }; S.save('yjlLog', [n]); S.save('yjQuitSt', { r: { a: [null, null, null, null] } });
  let calls = 0; const e = { cfg: {}, api: { candles: async () => { calls++; return Array.from({ length: 60 }, (_, i) => bar(i - 25, 100, 100.05, 99.95, 100)); } } };
  assert.equal(await Q.quTick(e, kst(10, 20)), false); assert.equal(calls, 0); await Q.quTick(e, kst(10, 40)); assert.equal(calls, 1); assert.equal(Q.quLoad().a.length, 5); assert.equal(await Q.quTick(e, kst(11)), false); mem.clear();
});
test('⚙ 설정 칸', () => { assert.match(read('app/index.html'), /name="yjNight"/); assert.match(read('app/js/main.js'), /c\.yjNight = /); });
