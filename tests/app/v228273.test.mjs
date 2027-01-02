// v228.273 🌊 스윙 엔진 1단계 (가상 매매만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), V = await import('../../app/js/swing.js'), Z = await import('../../app/js/zlab.js'), MC = await import('../../app/js/meetcode.js'), K = await import('../../app/js/market.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 500));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), M = 60e3, H = 3600e3, T0 = Date.UTC(2027, 0, 10, 3), wipe = () => { mem.clear(); V._swReset(); K.warnReset(); }, kst = t => new Date(t + 9 * H).toISOString().slice(0, 19);
// 가짜 빗썸: 값 함수 f(m, t) · 매시간 봉의 고가=종가=f
function mkApi(f, o = {}) {
  const A = { now: 0, n: 0, orders: 0, o, markets: async () => V.SW.coins.map(market => ({ market })), warnings: async () => o.warn || [],
    candles: async (m, u, c, to) => {
      A.n++; if (o.err) throw new Error('끊김'); const w = u === 'day' ? 24 * H : u * M, end = to ? Date.parse(to + '+09:00') - 1 : A.now, L = [];
      for (let t = Math.floor(end / w) * w; L.length < c; t -= w) { const p = f(m, Math.min(t + w, A.now)), lo = o.low?.(m, t, w) ?? p; L.push({ candle_date_time_kst: kst(t), opening_price: p, high_price: p, low_price: lo, trade_price: p, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e9 - V.SW.coins.indexOf(m) * 1e6 }); } return L;
    },
    orderbook: async m => { if (o.obErr) throw new Error('끊김'); const p = f(m, A.now), s = (o.spr ?? 0.02) / 200; return [{ market: m, orderbook_units: [{ ask_price: p * (1 + s), bid_price: p * (1 - s), ask_size: o.sz ?? 1e6, bid_size: o.sz ?? 1e6 }] }]; },
    ticker: async L => L.map(market => ({ market, trade_price: f(market, A.now) })) };
  for (const k of ['buyMarketKRW', 'buyLimit', 'sellLimit', 'sellMarket', 'cancel']) A[k] = async () => { A.orders++; throw new Error('주문 금지'); }; return A;
}
const eng = (api, cfg = {}) => ({ cfg: { ...S.DEFAULT_SETTINGS, swingC: 'off', mode: 'live', feePct: 0.04, slippagePct: 0.05, ...cfg }, st: { positions: [] }, api, logs: [], log(x) { this.logs.push(x); } });
const go = async (e, t) => { e.api.now = t; await V.swTick(e, t); };
// BTC 는 늘 오름 · ETH 는 T0 에 튐 · 나머지는 그대로
const base = (up = T0) => (m, t) => (m === 'KRW-BTC' ? 1e8 + (t - T0) / H * 1e-3 * (t < up ? 1 : 1) : m === 'KRW-ETH' ? (t >= up ? 5.1e6 : 5e6) : 1000);
const flatBtc = f => (m, t) => (m === 'KRW-BTC' ? 1e8 + (t > T0 - 30 * 24 * H ? 1e6 : 0) : f(m, t)); // 50일 평균 위 · 새 최고가는 아님

test('신호: 20일 최고가를 넘고 BTC 가 50일 평균 위일 때만 · 자료가 모자라면 null', () => {
  const B = Array.from({ length: 481 }, (_, i) => [T0 - (481 - i) * H, 100, 100]), C = Array.from({ length: 1200 }, (_, i) => [T0 - (1200 - i) * H, 50, i === 1199 ? 60 : 50]); B[480] = [T0 - H, 102, 101];
  assert.deepEqual(V.swSignal(B, C, T0), { px: 101, hi: 100, up: true, btc: true }); const q = B.map(b => [...b]); q[0][1] = 101; assert.equal(V.swSignal(q, C, T0).up, false, '같은 값은 돌파 아님');
  const c = C.map(b => [...b]); c[1199][2] = 40; assert.equal(V.swSignal(B, c, T0).btc, false); assert.equal(V.swSignal(B.slice(1), C, T0), null); assert.equal(V.swSignal(B, C.slice(1), T0), null); assert.equal(V.swSignal(B, C, T0 + H), null);
});
test('리스크 슬롯: 스윙 값은 따로 · 회의 손절 상한 1.2% 그대로 · 10분·3일 쉼·4자리', () => {
  assert.deepEqual([V.SW_RISK.stopPct, V.SW_RISK.holdMs / H, V.SW_RISK.coolMs / H, V.SW_RISK.maxOpen, V.SW_RISK.lateMs / M], [3, 72, 72, 4, 10]); assert.equal(MC.MEET_CONFIG.plan.maxStopPct, 1.2); assert.ok(Object.isFrozen(V.SW_RISK));
  const g = (rows, d = M) => V.swGuard(rows, 'KRW-A', T0, T0 + d); assert.equal(g([]), ''); assert.equal(g([], 10 * M), ''); assert.equal(g([], 10 * M + 1), 'late'); assert.equal(g([{ m: 'KRW-A', T: T0 - 71 * H, s: 'done' }]), 'cool'); assert.equal(g([{ m: 'KRW-A', T: T0 - 72 * H, s: 'done' }]), '');
  const o = n => Array.from({ length: n }, (_, i) => ({ m: 'KRW-' + i, T: T0 - H, s: 'open' })); assert.equal(g(o(3)), ''); assert.equal(g(o(4)), 'full');
});
test('호가 체결값: 여러 칸 평균 · 모자라면 없음', () => {
  const ob = { orderbook_units: [{ ask_price: 100, ask_size: 50, bid_price: 99, bid_size: 1 }, { ask_price: 110, ask_size: 1000, bid_price: 90, bid_size: 1 }] };
  assert.equal(V.swFill(ob, 'ask', 5000), 100); const p = V.swFill(ob, 'ask', 10000); assert.ok(p > 104 && p < 105); assert.equal(V.swFill(ob, 'bid', 2), 94.5); assert.equal(V.swFill(ob, 'bid', 3), null); assert.equal(V.swFill(null, 'ask', 1), null);
});
test('한 바퀴: 켠 뒤 신호 → 10분 안 가상 매수 → 72시간 뒤 가상 매도 · 비용을 뺌 · 주문 0', async () => {
  wipe(); const e = eng(mkApi(flatBtc(base()))); await go(e, T0 - 30 * M); let b = V.swBook(); assert.ok(b.since > 0); assert.equal(b.rows.length, 0); assert.equal(Object.keys(b.seen).length, 8);
  await go(e, T0 + 20e3); const r = V.swBook().rows; assert.equal(r.length, 1); assert.deepEqual([r[0].m, r[0].s, r[0].T], ['KRW-ETH', 'open', T0]); assert.ok(r[0].d >= 20 && r[0].d < 30); assert.ok(Math.abs(r[0].st / r[0].e - 0.97) < 1e-9);
  const n = e.api.n; await go(e, T0 + 40e3); assert.equal(e.api.n, n, '같은 시간에는 봉을 다시 안 받음'); await go(e, T0 + 71 * H); assert.equal(V.swBook().rows[0].s, 'open'); await go(e, T0 + 72 * H + M);
  const d = V.swBook().rows[0]; assert.equal(d.s, 'done'); assert.equal(d.w, 'time'); assert.ok(Math.abs(d.r - (-0.18 - 0.02)) < 0.002, String(d.r)); assert.equal(e.api.orders, 0); assert.deepEqual(e.st, { positions: [] });
});
test('손절: 값이 닿으면 바로 · 꺼져 있던 동안 닿았으면 봉으로 찾아 더 나쁜 값', async () => {
  wipe(); let drop = Infinity; const f0 = flatBtc(base()), f = (m, t) => (m === 'KRW-ETH' && t >= drop ? 4.9e6 : f0(m, t)); let e = eng(mkApi(f)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); drop = T0 + 5 * M; await go(e, T0 + 6 * M); let r = V.swBook().rows[0]; assert.equal(r.w, 'stop'); assert.ok(r.r < -3.9);
  wipe(); e = eng(mkApi(f0, { low: (m, t, w) => (m === 'KRW-ETH' && t <= T0 + 5 * H && t + w > T0 + 5 * H ? 4.8e6 : undefined) })); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); await go(e, T0 + 20 * H); r = V.swBook().rows[0]; assert.equal(r.w, 'stop'); assert.ok(Math.abs(r.r + 3.18) < 0.001, '지금 값이 높아도 손절 값으로'); 
});
test('v228.275 손절이 1.2%였다면: −1.3%에 기록하고 진짜(3%) 거래는 이어 감 · 안 닿으면 같은 결과', async () => {
  wipe(); let k = 1; const f0 = flatBtc(base()), f = (m, t) => f0(m, t) * (m === 'KRW-ETH' ? k : 1); let e = eng(mkApi(f)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); k = 0.987; await go(e, T0 + 2 * M); let r = V.swBook().rows[0]; assert.equal(r.s, 'open'); assert.ok(Math.abs(r.r12 + 1.5) < 0.03, String(r.r12)); assert.equal(r.t12, T0 + 2 * M); const y = r.r12;
  k = 1.05; await go(e, T0 + 3 * M); await go(e, T0 + 72 * H + M); r = V.swBook().rows[0]; assert.equal(r.s, 'done'); assert.ok(r.r > 4.7); assert.equal(r.r12, y); assert.deepEqual([V.swCmp([r]).cut, V.swCmp([r]).back], [1, 1]);
  wipe(); k = 1; e = eng(mkApi(f)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); await go(e, T0 + 72 * H + M); r = V.swBook().rows[0]; assert.equal(r.r12, r.r); assert.equal(r.t12, undefined);
  wipe(); e = eng(mkApi(f)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); k = 0.95; await go(e, T0 + 2 * M); r = V.swBook().rows[0]; assert.equal(r.w, 'stop'); assert.equal(r.r12, r.r, '한 번에 크게 빠지면 둘 다 같은 값');
});
test('10분: 못 사면 까닭을 남기고 취소 · 늦게 켜면 늦음 · 다음 시간에 다시 안 삼', async () => {
  for (const [o, y] of [[{ obErr: 1 }, 'net'], [{ spr: 0.5 }, 'spr'], [{ sz: 1e-9 }, 'depth'], [{ warn: [{ market: 'KRW-ETH' }] }, 'warn']]) {
    wipe(); const e = eng(mkApi(flatBtc(base()), o)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); assert.equal(V.swBook().rows[0].s, 'wait', y); await go(e, T0 + 11 * M); const r = V.swBook().rows[0]; assert.deepEqual([r.s, r.y], ['miss', y]); await go(e, T0 + H + 20e3); assert.equal(V.swBook().rows.length, 1);
  }
  wipe(); const o = { obErr: 1 }, e = eng(mkApi(flatBtc(base()), o)); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); o.obErr = 0; await go(e, T0 + 5 * M); assert.equal(V.swBook().rows[0].s, 'open', '10분 안에 풀리면 삼'); assert.ok(V.swBook().rows[0].d >= 300); assert.equal(V.swBook().rows[0].y, undefined);
  wipe(); const z = eng(mkApi(flatBtc(base()))); await go(z, T0 - 30 * M); V._swReset(); await go(z, T0 + 5 * H + 20e3); assert.deepEqual([V.swBook().rows[0].T, V.swBook().rows[0].s, V.swBook().rows[0].y], [T0, 'miss', 'late']);
});
test('켜기 전 신호는 안 세고 3일 쉼만 지킴 · BTC 가 약하면 신호 없음 · 끔·보기 전용·끊김', async () => {
  wipe(); let e = eng(mkApi(flatBtc(base(T0 - 10 * H)))); await go(e, T0 + 20e3); assert.deepEqual(V.swBook().rows.map(r => r.s), ['pre']); assert.equal(V.swGate(V.swBook().rows).all, 0);
  wipe(); e = eng(mkApi((m, t) => (m === 'KRW-BTC' ? 1e8 - (t > T0 - 30 * 24 * H ? 1e6 : 0) : base()(m, t)))); await go(e, T0 - 30 * M); await go(e, T0 + 20e3); assert.equal(V.swBook().rows.length, 0);
  for (const x of [eng(mkApi(base()), { swingLab: 'off' }), { ...eng(mkApi(base())), roOn: 1 }]) { wipe(); await go(x, T0 + 20e3); assert.equal(x.api.n, 0); assert.equal(mem.has('pt.swingLog'), false); }
  wipe(); e = eng(mkApi(base(), { err: 1 })); for (let i = 0; i < 12; i++) await go(e, T0 + i * 5e3); assert.ok(e.api.n <= 2, `끊겨도 요청을 쏟지 않음 ${e.api.n}`);
});
const rows = (v, miss = 0) => [...v.map((r, i) => ({ m: 'KRW-A', T: i, s: 'done', r, d: 30 })), ...Array.from({ length: miss }, (_, i) => ({ m: 'KRW-B', T: i, s: 'miss', y: 'late' }))], good = Array.from({ length: 30 }, (_, i) => (i % 2 ? 2 : -1));
test('관문: 여섯 가지가 모두 차야 통과 · 대박 하나에 기대면 탈락', () => {
  const k = L => V.swGate(L).C.filter(c => !c[2]).map(c => c[0]); assert.equal(V.swGate(rows(good)).ok, true); assert.deepEqual(k(rows(good.slice(1))), ['n']); assert.deepEqual(k(rows(good, 4)), ['fill']); assert.deepEqual(k(rows(good, 3)), []);
  assert.ok(k(rows([40, ...Array(29).fill(-1)])).includes('cut')); assert.ok(k(rows([...Array(15).fill(-1), ...Array(15).fill(3)])).includes('a')); assert.ok(k(rows([...Array(15).fill(3), ...Array(15).fill(-1)])).includes('b')); assert.equal(V.swGate([]).ok, false);
  const g = V.swGate([...rows(good), { m: 'x', T: 1, s: 'miss', y: 'full' }, { m: 'x', T: 1, s: 'pre' }]); assert.equal(g.fill, 100, '자리 없음·켜기 전은 체결률에서 뺌'); assert.equal(g.full, 1); assert.equal(g.net, 50); assert.equal(g.win, 50);
});
test('알림: 통과하면 한 번만 · 아무 설정도 안 바꿈', () => {
  wipe(); const e = eng({}), c = JSON.stringify(e.cfg), out = [], send = t => (out.push(t), true); S.save('swingLog', { since: 1, rows: rows(good.slice(1)) }); assert.equal(V.swAsk(e, 5, send), false); S.save('swingLog', { since: 1, rows: rows(good) }); assert.equal(V.swAsk(e, 5, send), true); assert.equal(V.swAsk(e, 6, send), false);
  assert.equal(out.length, 1); assert.match(out[0], /초소액 실전 검토/); assert.match(out[0], /자동으로 안 바뀌어요/); assert.equal(e.logs.length, 1); assert.equal(V.swBook().ask, 5); assert.equal(JSON.stringify(e.cfg), c);
});
test('분리: 주문·보유·금액을 안 건드림 · 읽는 곳은 설치와 화면뿐', () => {
  const src = read('app/js/swing.js').replace(/\/\/.*$/gm, ''); assert.doesNotMatch(src, /broker|buyMarketKRW|buyLimit|sellMarket|sellLimit|approve|propose|positions|saveSettings|big_meeting|size_multiplier|llm/);
  const use = readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'swing.js' && /\/swing\.js'/.test(read('app/js/' + f))); assert.deepEqual(use.sort(), ['meetline.js', 'meetone.js', 'simpass.js', 'swlive.js', 'zlab.js'] /* 🌊 v228.288 신호는 회의가 읽음 · 주문은 회의만 · 📏 v228.275 기록·집계만 */);
  class X { tick() { return 5; } } V.swInstall(X); V.swInstall(X); const x = new X(); x.cfg = {}; assert.equal(x.tick(), 5); assert.equal(Engine.prototype.__swgIn, 1);
});
test('카드 · 연결', () => {
  wipe(); const cfg = { ...S.DEFAULT_SETTINGS, swingC: 'off', mode: 'live' }; assert.match(V.swCard(cfg), /0\/30건/); S.save('swingLog', { since: 1, rows: [...rows(good, 1), { m: 'KRW-<b>', T: T0, s: 'open', ea: T0, e: 1, st: 0.97, d: 3 }] }); const h = V.swCard(cfg); assert.match(h, /30\/100건/); assert.match(h, /관문을 다 넘었어요/); assert.match(h, /진짜 주문은 안 나가요/); assert.doesNotMatch(h, /<b><b>|undefined|NaN/); assert.match(V.swCard({ ...cfg, swingLab: 'off' }), /꺼 두었어요/);
  assert.match(Z.zlabHtml(Z.zlabModel({ cfg, trades: [] })), /스윙 엔진/); assert.equal(S.DEFAULT_SETTINGS.swingLab, 'shadow');
  for (const [f, r] of [['app/index.html', /<select name="swingLab"><option value="shadow">/], ['app/js/main.js', /c\.swingLab = f\.elements\.swingLab/], ['app/js/settingsui.js', /swingLab: \['proof'/], ['app/js/proofboard.js', /'swingLab'/], ['app/js/backup.js', /'swingLog'/], ['app/sw.js', /js\/swing\.js/]]) assert.match(read(f), r, f);
});
