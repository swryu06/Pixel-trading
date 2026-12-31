// 🏁 v228.209 유진 최종 규칙 (숫자는 지어낸 예시)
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

test('🏁① 관문: 55%↑ 만 · 못 보면 안 삼 · 순위 밖 · 끔이면 예전', async () => {
  const run = async (o = {}) => F.yfGate({ cfg: { tkFlow55: 'on', ...o.cfg }, api: { ticks: o.ticks || (async () => tick(20, 11)) }, polls: o.polls }, 'KRW-A', [], Date.now());
  assert.equal((await run()).no, ''); assert.match((await run({ ticks: async () => tick(20, 10) })).no, /50% < 55%/);
  assert.match((await run({ ticks: async () => tick(4, 4) })).no, /못 봄/); assert.match((await run({ ticks: async () => { throw new Error('x'); } })).no, /못 봄/); assert.match((await run({ ticks: () => new Promise(() => {}) })).no, /못 봄/);
  assert.equal((await run({ cfg: { tkFlow55: 'off' }, ticks: async () => tick(20, 0) })).no, '');
  const acc = (k, a) => Object.fromEntries([...Array.from({ length: 45 }, (_, i) => [`KRW-T${i}`, k * 1e9]), ['KRW-A', a]]), polls = a => [{ at: Date.now() - 40 * 60e3, acc: acc(1, 0) }, { at: Date.now(), acc: acc(2, a) }];
  assert.match((await run({ polls: polls(1e6) })).no, /40위 밖/); assert.equal((await run({ polls: polls(9e9) })).no, '');
});
test('🏁④ 3연패 30분 · 4연패도 30분 · 이기면 풀림 · 다른 코인·회의 매수는 안 셈', () => {
  const L = [tr('A', -1, 5), tr('A', -1, 4), tr('A', -1, 0.2)];
  assert.equal(F.blackOf(L.slice(1), 'A', NOW), null); assert.equal(F.blackOf(L, 'A', NOW).n, 3); assert.equal(F.blackOf(L, 'B', NOW), null); assert.equal(F.blackOf(L, 'A', NOW + 0.4 * HH), null);
  assert.ok(F.blackOf([...L, tr('A', -1, 0.1)], 'A', NOW + 0.3 * HH)); assert.equal(F.blackOf([...L, tr('A', -1, 0.1)], 'A', NOW + 0.5 * HH), null); assert.equal(F.blackOf([...L, tr('A', 1, 0.1)], 'A', NOW), null); assert.equal(F.blackOf(L.map(t => ({ ...t, via: 'reentry' })), 'A', NOW), null);
});
test('🏁② 되돌리기: 5연속 손실 · 10번 합계 −3% · 한 번 되돌리면 유지 · 끄면 새로', () => {
  mem.clear(); const said = [], sent = [], e = { cfg: { yjWide: 'on' }, ui: { say: (w, t) => said.push(t) } }, send = (t, k) => { sent.push([t, k]); return true; };
  const L = [-1, -1, -1, -1, 0.1].map((p, i) => tr('A', p, 20 - i)); L.forEach(t => F.markWide(t.pid, 1, 0.5));
  assert.equal(F.wideCheck(e, L, send), false); assert.equal(F.wideOn(e.cfg), true);
  const M2 = [...L, ...[-1, -1, -1, -1, -1].map((p, i) => tr('B', p, 10 - i))]; assert.equal(F.wideCheck(e, M2, send), false, '넓히지 않은 거래는 안 셈');
  M2.slice(5).forEach(t => F.markWide(t.pid, 1, 0.5)); assert.equal(F.wideCheck(e, M2, send), true); assert.equal(F.wideOn(e.cfg), false); assert.match(sent[0][0], /5번 연속/);
  F.wideCheck(e, M2, send); assert.equal(sent.length, 1); assert.equal(said.length, 1);
  F.wideCheck({ cfg: { yjWide: 'off' } }, M2, send); assert.equal(F.wideOn(e.cfg), true); assert.equal(F.wideCheck(e, M2, send), false);
  const mix = [-1, -1, 0.2, -1, -1, 0.2, -1, -1, 0.2, -1]; assert.match(F.wideStat(mix.map((p, i) => tr('C', p, 30 - i)), { wd: mix.map((_, i) => [`C${30 - i}`]) }).why, /10번 합계/);
  const w = F.widen(1, 0.6, 1); assert.deepEqual([w.tg, w.sl, w.k], [1.25, 0.75, 0.8]); assert.equal(F.widen(1, 0.9, 1), null);
});
test('🏁⑤ 집중 15: 번 코인 → 전담 → 거래대금 · 진 코인·쉬는 코인 뺌 · 크기', () => {
  const top = Array.from({ length: 40 }, (_, i) => `T${i}`), t = [tr('T30', 1, 9), tr('T30', 1, 8), tr('T30', -0.5, 7), tr('T0', -1, 9), tr('T0', -1, 8), tr('T0', 1, 7), tr('T0', -1, 6)];
  const L = F.focusOf(t, { top, desk: ['T20', 'X'], now: NOW }); assert.equal(L.length, 15); assert.deepEqual(L.slice(0, 3).map(x => x.m), ['T30', 'T20', 'T1']); assert.ok(!L.some(x => x.m === 'T0' || x.m === 'X'));
  const f = { set: new Set(['A']), line: 5 }; assert.deepEqual([F.focusK(f, 'A', 1, 1e5), F.focusK(f, 'A', 6, 1e5), F.focusK(f, 'B', 1, 1e5), F.focusK(f, 'B', 1, 8000), F.focusK(f, 'B', 1, 5500), F.focusK(null, 'B', 1, 9)], [1, 0.5, 0.5, 0.75, 1, 1]);
});
test('🏁③ 만기 예외: 본전 위 + 추세면 120분까지 · 아니면 예전', () => {
  Y.yhClear(); const c = { feePct: 0.04, slippagePct: 0.05, yjHold: 'on' }, p = (o = {}) => ({ market: 'KRW-A', via: 'tk:ema', entry: 100, stop: 99.5, initStop: 99.5, target: 102, openedAt: NOW - 50 * 60e3, tk: { mm: 45, tr: 0.35 }, ...o });
  assert.equal(RK.tkExit(p(), 101, c, NOW), 'time', '추세 모름'); Y.yhSet('KRW-A', { at: NOW, ok: true });
  const a = p(); assert.equal(RK.tkExit(a, 101, c, NOW), 'trail'); assert.ok(a.stop > 100.18 && a.stop < 101); assert.equal(RK.tkExit(a, 101, c, NOW), ''); assert.equal(RK.tkExit(a, 102, c, NOW), 'target');
  assert.equal(RK.tkExit(p(), 100.1, c, NOW), 'time', '본전 아래'); assert.equal(RK.tkExit(p({ openedAt: NOW - 121 * 60e3 }), 101, c, NOW), 'time'); assert.equal(RK.tkExit(p(), 101, { ...c, yjHold: 'off' }, NOW), 'time'); assert.equal(RK.tkExit(a, 101, c, NOW + 200e3), 'time', '낡은 추세');
  assert.equal(RK.deskExit(p({ via: 'desk', dk: {}, tk: undefined, maxMin: 30 }), 101, c, NOW), 'trail'); assert.equal(RK.scalpExit(p({ via: 'hunt', tk: undefined, scalp: true, openedAt: NOW - 61 * 60e3 }), 101, c, NOW), 'trail');
  assert.equal(RK.scalpExit(p({ via: undefined, tk: undefined, scalp: true, openedAt: NOW - 61 * 60e3 }), 101, c, NOW), 'scalpmax', '회의 보유는 그대로');
  const up = Array.from({ length: 40 }, (_, i) => ({ c: 100 + i, v: 1 })); assert.equal(Y.trendOf(up, 141).ok, true); assert.equal(Y.trendOf(up, 101).why, '거래량 유지'); assert.equal(Y.trendOf(up.map((b, i) => ({ ...b, v: i > 30 ? 0.1 : 1 })), 101).ok, false);
});
test('🏁 익절 뒤 쿨다운 없음 · BTC 급락 때 히스토그램 보유도', () => {
  assert.equal(G.coolFrom([tr('A', 0.4, 0.1, { why: 'stop' })], 'A', NOW, 30 * 60e3), 0); assert.ok(G.coolFrom([tr('A', -0.4, 0.1)], 'A', NOW, 30 * 60e3) > NOW);
  const q = { market: 'A', via: 'sqzh', sqh: {}, stop: 98 }; assert.equal(G.tighten([q], { A: 100 }).length, 1); assert.equal(q.stop, 99);
});
test('🏁 📐 길 끝까지: 관문 막음 · 폭 ×1.25 · 금액 ×0.8 · 호가 배수 기록', async () => {
  const on = { tkFlow55: 'on', yjWide: 'on' }, go = async (cfg, ticks) => { fresh(); const a = incident(), s = a.R.sig[0], { eng, calls } = fakeEng({ cfg }); eng.api.ticks = ticks; const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000); await new Promise(z => setTimeout(z, 5)); return { r, b: calls.find(c => c[0] === 'buy')?.[1], calls }; };
  const no = await go(on, async () => tick(20, 5)); assert.match(no.r.no, /25% < 55%/); assert.ok(!no.b && !no.calls.some(c => /매수 걸기/.test(c[2] || '')));
  const x = await go({}, async () => tick(20, 5)), y = await go(on, async () => tick(20, 15)); assert.ok(x.r.pos && y.r.pos, JSON.stringify([x.r, y.r]));
  assert.ok(Math.abs(y.b.targetPct / x.b.targetPct - 1.25) < 0.02 && Math.abs(y.b.slAct / x.b.slAct - 1.25) < 0.02, JSON.stringify([x.b.targetPct, y.b.targetPct])); assert.ok(y.b.sizeK / x.b.sizeK > 0.78 && y.b.sizeK / x.b.sizeK < 0.84, `${y.b.sizeK / x.b.sizeK}`); assert.equal(y.b.stopPct, x.b.stopPct);
  assert.ok((y.b.slAct + 0.18) * y.b.sizeK <= (x.b.slAct + 0.18) * x.b.sizeK * 1.005, '손절 때 비용까지 잃는 돈이 늘지 않음'); assert.equal(F.yfSt().wd[0][0], 'n'); assert.equal(G.flowRows()[0][1], 75);
});
test('🏁 데스크·급등 길도 codeBuy 관문을 지남', async () => {
  const logs = [], e = { ...CB.methods, cfg: { tkFlow55: 'on' }, api: { ticks: async () => tick(20, 2) }, codeNo: () => '', log: t => logs.push(t), names: {}, st: { day: {}, positions: [] } };
  for (const via of ['desk', 'hunt', 'sqzh']) { const r = await e.codeBuy({ m: 'KRW-Q', px: 100, stopPct: 0.8, targetPct: 1.5, via }, Date.now()); assert.match(r.no, /10% < 55%/, via); }
  e.cfg.huntTight = 'on'; assert.match((await e.codeBuy({ m: 'KRW-Q3', px: 100, stopPct: 0.8, targetPct: 1.5, via: 'hunt' }, Date.now())).no, /10% < 60%/, '🔥🔒 v228.211 하준은 60% 하나로');
});
test('🏁 호가 배수 비교 · 카드', () => {
  mem.clear(); const T = [tr('A', 1, 3), tr('A', -1, 2), tr('A', 1, 1)], D = F.depthStat([['A3', 60, 1, 6], ['A2', null, null, 12], ['A1', 60, 1, 25], ['zz', 1, 1, 9]], T); assert.deepEqual(D.map(x => x.n), [1, 1, 1]);
  const h = F.yfCard({ ...ST.DEFAULT_SETTINGS, mode: 'live' }, T); assert.match(h, /20배 이상/); assert.doesNotMatch(h, /undefined|NaN|null/);
});
test('🏁 30·50번 중간 점검: 한 번씩 · 100번 보고는 그대로', () => {
  mem.clear(); const t0 = YR.YR.from + HH, mk = n => Array.from({ length: n }, (_, i) => ({ market: `KRW-${'ABCD'[i % 4]}`, via: 'tk:ema', pct: i % 4 ? -0.5 : 1, pnl: 10, holdMin: 20, mode: 'live', opened: iso(t0 + i), at: iso(t0 + i + 1), pid: `p${i}` })), out = [], send = (t, k) => { out.push([k, t]); return true; };
  assert.equal(YR.yrMidTick({}, mk(29), NOW, send), false); assert.ok(YR.yrMidTick({}, mk(30), NOW, send)); assert.equal(YR.yrMidTick({}, mk(31), NOW, send), false); assert.ok(YR.yrMidTick({}, mk(50), NOW, send)); assert.ok(YR.yrTick({}, mk(100), NOW, send)); assert.equal(YR.yrMidTick({}, mk(101), NOW, send), false);
  assert.deepEqual(out.map(x => x[0]), ['yjrep:30', 'yjrep:50', 'yjrep:100']); for (const w of [/승률 27%/, /순수익 \+300원/, /평균 보유 20분/, /잘 번 코인: A/, /많이 잃은 코인: B/, /출렁임 평균: 기록 없음/]) assert.match(out[0][1], w);
  assert.ok(ST.load(YR.YR.key, {}).m30 && ST.load(YR.YR.key, {}).at);
});
test('🧳 연습 기록 폰에 남기기: 받은 것만 씀 · 서버 모드가 끝났으면 안 씀', async () => {
  mem.clear(); const got = new Map([['techLaneSt', '{"rsi":{"lv":1}}'], ['yjFlowF', '[["a",60]]'], ['tkSlip', '{깨짐']]), wr = {}, S2 = { viewRaw: k => got.get(k) ?? null, importRaw: (k, r) => { wr[k] = r; return true; } }, want = new Set();
  const v = { on: true, vd: { want: k => want.add(k), pull: async () => ({ ok: true, n: 2, bytes: 100 }) } }, ls = { getItem: k => mem.get(k) ?? null, setItem: (k, x) => mem.set(k, x) };
  assert.equal(await K.ykTick(v, S2, { ls }), 2); assert.deepEqual(Object.keys(wr), ['techLaneSt', 'yjFlowF']); assert.equal(want.size, K.YK.keys.length); assert.equal(await K.ykTick(v, S2, { ls }), 0);
  assert.equal(await K.ykPull({ on: false, vd: v.vd }, S2, { ls }), 0); assert.equal(await K.ykPull({ on: true, vd: { want() {}, pull: () => new Promise(() => {}) } }, { viewRaw: () => null, importRaw: () => true }, { ls, ms: 50 }), 0);
  const V = await import('../../app/js/viewdata.js'); for (const k of K.YK.keys) assert.ok(V.viewOk(k), k); for (const k of ['state', 'settings', 'journal']) assert.ok(!K.YK.keys.includes(k));
});
