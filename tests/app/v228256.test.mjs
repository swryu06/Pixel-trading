// ⬆ v228.256 유진 첫 단계 ×0.5 · 자동 되돌림 (숫자는 지어낸 예시)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const TB = await import('../../app/js/tkbrk.js');
const EX = await import('../../app/js/tkexh.js');
const RR = await import('../../app/js/tkrr.js');
const RF = await import('../../app/js/labrf.js');
const BK = await import('../../app/js/backup.js');
const UI = await import('../../app/js/settingsui.js');
const { deskCols } = await import('../../app/js/desktech.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T14:00:00Z');
const cost = { fee: 0.04, slip: 0.05 }, RTC = 0.18;

const raw = bars => bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 }));
const colsOf = bars => deskCols(raw(bars), 1);
const flat = (n, px, rng = 0.0006) => Array.from({ length: n }, () => ({ o: px, h: px * (1 + rng / 2), l: px * (1 - rng / 2), c: px, v: 1e6 }));
function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: { 'KRW-SOL': '솔라나' },
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]),
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
const fresh = () => { mem.clear(); TR.tkReset(); RR.rrReset(); EX.exReset(); RF.rfReset?.(); RF.rfArm?.(null); };

// 사고 장면 (솔라나 · 호가 한 칸 50원): 신호 봉 81,500 → 81,800 (몸통 가운데 81,650) · 다음 봉 저가 81,660 · 81,750 양봉 마감 = 첫 되돌림
const M = 'KRW-SOL';
const sigBar = { o: 81500, h: 81850, l: 81500, c: 81800, v: 9e6 }, rt1 = { o: 81700, h: 81800, l: 81660, c: 81750 };
function incident(extra = []) {
  const g = TR.tkLoad(), R = TR.tkRt(), b = flat(60, 81500); b.push(sigBar);
  const S0 = colsOf(b), i0 = S0.n - 1, at = S0.t[i0] * 60e3 + 30e3;
  // 체결: 1분 매수 100% · 금액 ×13.7 (flowOf 가 센 값 그대로)
  const now = at, old = Array.from({ length: 10 }, (_, k) => ({ t: now - 100e3 - k * 25e3, p: 81500, v: 1e6, buy: k % 2 === 0 })), hot = Array.from({ length: 10 }, (_, k) => ({ t: now - k * 5e3, p: 81800 - k * 10, v: 13.71 * (1e7 / ((325e3 - 60e3) / 60e3)) / 10, buy: true })); // 금액 ×13.71 (5분 평균 대비)
  const fx = TL.flowOf([...old, ...hot], now);
  TR.tkBkArm(g, R, { id: 'flow', m: M, at, e: 81750, why: fx.why, sv: fx.x, bp: fx.bp, fx: fx.x }, at, cost);
  const S1 = colsOf([...b, rt1, ...extra]), out = TR.tkRtResolve(g, R, M, S1, at + 90e3);
  return { g, R, fx, out, S1, i0, line: TB.tkBkRef(S0, i0), t0: S0.t[i0] };
}
const obOf = (bid, at) => ({ [M]: { bid, ask: bid + 50, sp: 0.06, at, depth: 1e9, bd: 1e9, tk: 50 } });

const F = await import('../../app/js/yjfinal.js'), Y = await import('../../app/js/yjhold.js'), G = await import('../../app/js/yjguard.js'), RK = await import('../../app/js/risk.js'), YR = await import('../../app/js/yjrep.js'), K = await import('../../app/js/yjkeep.js'), CB = await import('../../app/js/codebuy.js'), ST = await import('../../app/js/store.js');
const HH = 3600e3, iso = t => new Date(t).toISOString();
const tr = (m, pct, h, o = {}) => ({ market: m, via: 'tk:ema', pct, pnl: pct * 100, why: pct < 0 ? 'stop' : 'target', at: iso(NOW - h * HH), pid: `${m}${h}`, mode: 'live', ...o });
const NOW = Date.now();
const tick = (n, buy) => Array.from({ length: n }, (_, i) => ({ timestamp: Date.now() - i * 1000, trade_price: 100, trade_volume: 1, ask_bid: i < buy ? 'BID' : 'ASK' }));


const mk = (ps, o = {}) => ps.map((p, i) => ({ market: 'KRW-A', via: 'tk:ema', pct: p, pnl: p, mode: 'live', at: new Date(1e12 + i * 6e4).toISOString(), pid: `h${i}`, ...o })), ids = n => Array.from({ length: n }, (_, i) => `h${i}`);
const st = n => { mem.clear(); S.save('yjFinSt', { wd: [], h5: ids(n) }); }, E = (c = {}) => ({ cfg: { yjHalf: 'on', ...c }, ui: { say() {} } });
test('⬆ 기본 켬 · 첫 단계만 · 끄면 예전', () => {
  mem.clear(); assert.equal(S.DEFAULT_SETTINGS.yjHalf, 'on'); assert.match(read('app/index.html'), /name="yjHalf"/); assert.ok(UI.FIELDS?.yjHalf ?? /yjHalf: \['proof'/.test(read('app/js/settingsui.js')));
  assert.deepEqual([F.halfK(E(), [], 0), F.halfK(E(), [], 1), F.halfK(E(), [], 2), F.halfK(E(), [], 0, true), F.halfK(E({ yjHalf: 'off' }), [], 0), F.halfK({}, [], 0), F.halfK(E(), null, 0)], [2, 1, 1, 1, 1, 1, 2]);
});
test('⬆ 최근 10번 합계 −3% 이하면 바로 ×0.25 + 텔레그램 한 번 · 껐다 켜면 새로', () => {
  st(5); const sent = [], send = (t, k) => { sent.push([t, k]); return true; }, e = E();
  assert.equal(F.halfCheck(e, mk([-0.5, -0.5, -0.5, -0.5, -0.9]), send), false, '−2.9% 는 아직'); const T = mk([-0.5, -0.5, -0.5, -0.5, -1]);
  assert.equal(F.halfCheck(e, T, send), true); assert.equal(F.halfCheck(e, [], send), true, '기록이 줄어도 그대로'); assert.equal(sent.length, 1); assert.match(sent[0][0], /×0.5 → ×0.25/); assert.equal(F.halfK(e, [], 0), 1);
  F.halfCheck(E({ yjHalf: 'off' }), T, send); assert.equal(F.halfK(e, T, 0), 2); assert.equal(sent.length, 1);
});
test('⬆ 20번부터 최근 20번 합계 마이너스면 되돌림 · 벌면 유지 · 예전 크기 거래는 안 셈', () => {
  const lo = Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.3 : -0.35)), hi = lo.map(x => x + 0.1);
  st(20); assert.equal(F.halfStat(mk(lo.slice(0, 19))).why, ''); assert.match(F.halfStat(mk(lo)).why, /20번 합계/); assert.equal(F.halfStat(mk(hi)).why, '');
  st(0); assert.equal(F.halfStat(mk(Array(20).fill(-2))).n, 0); assert.equal(F.halfCheck(E(), mk(Array(20).fill(-2)), () => true), false);
});
test('⬆ 텔레그램이 안 가면 다시 보냄 · 카드', () => {
  st(3); const T = mk([-1, -1, -1.5]); let n = 0; F.halfCheck(E(), T, () => { n++; return false; }); F.halfCheck(E(), T, () => { n++; return true; }); F.halfCheck(E(), T, () => { n++; return true; }); assert.equal(n, 2);
  assert.match(F.yfCard({ yjHalf: 'on' }, T), /×0.25 로 되돌림/); st(0); assert.doesNotMatch(F.yfCard({ yjHalf: 'on' }, []), /undefined|NaN/);
});
test('⬆ 📐 길 끝까지: 주문 크기 2배 · 표시 저장 · 되돌리면 예전 크기 · 목표·손절 같음', async () => {
  const go = async (cfg, back) => { fresh(); if (back) S.save('yjFinSt', { wd: [], h5: [], hb: { at: 1, why: 'x', tg: 1 } }); const a = incident(), s = a.R.sig[0], { eng, calls } = fakeEng({ cfg }); const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000); return { r, b: calls.find(c => c[0] === 'buy')?.[1], h: F.yfSt().h5, c: calls.map(c => c[2] || '').join() }; };
  const x = await go({}), y = await go({ yjHalf: 'on' }), z = await go({ yjHalf: 'on' }, true); assert.ok(x.b && y.b && z.b, JSON.stringify([x.r, y.r, z.r]));
  assert.ok(Math.abs(y.b.sizeK / x.b.sizeK - 2) < 0.01, `${y.b.sizeK / x.b.sizeK}`); assert.deepEqual([y.b.stopPct, y.b.targetPct, y.b.slAct], [x.b.stopPct, x.b.targetPct, x.b.slAct]); assert.deepEqual(y.h, ['n']); assert.match(y.c, /×0\.5/); assert.equal(z.b.sizeK, x.b.sizeK); assert.deepEqual(z.h, []); assert.ok(!x.h?.length);
});
test('⬆ 늦게 확인된 매수도 셈 · 모의 거래는 실전에 안 섞음', () => {
  st(0); const e = { ...E({ mode: 'live' }), st: { positions: [{ id: 'z1', via: 'tk:ema', tk: { h5: 1 } }, { id: 'z2', via: 'tk:ema', tk: {} }, { id: 'z3', via: 'meet', tk: { h5: 1 } }] } };
  F.halfCheck(e, [], () => true); assert.deepEqual(F.yfSt().h5, ['z1']);
  st(3); assert.equal(F.halfCheck(E({ mode: 'live' }), mk([-2, -2, -2], { mode: 'dry' }), () => true), false); assert.equal(F.halfCheck(E({ mode: 'live' }), mk([-2, -2, -2]), () => true), true);
});
