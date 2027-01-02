// v162 고침 (검증 14건): 🪝 추격 대기 · 🏃 더 들고 가기 + 📐 방식 고르기 · 📡 넓힌 감시
//  각 시험은 고치기 전 코드에서 실패해야 함 (F 번호 = 검증 항목)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../../app/js/entry.js';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import * as A from '../../app/js/autopsy.js';
import * as AN from '../../app/js/analog.js';
import * as XB from '../../app/js/scorelearn.js';
import * as U from '../../app/js/upgate.js';
import { checkExit } from '../../app/js/risk.js';
import { normalize, SELL } from '../../app/js/sellmeet.js';
import { methods } from '../../app/js/engine-sell.js';
import { styleFields } from '../../app/js/engine-rules.js';
import { SCALP } from '../../app/js/sim.js';
import { bookImbalance } from '../../app/js/ta.js';
import { UpbitLead, _resetUpbit, UPBIT } from '../../app/js/upbit.js';
import { _resetBinance } from '../../app/js/binance.js';

const T0 = Date.parse('2026-12-01T00:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ascii = s => /^[\x20-\x7e]*$/.test(s);
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
const reset = () => { for (const k of ['chaseLog', 'chaseOff', 'preds', 'journal', 'autGhost', 'autRules', 'driftGate', 'driftOff', 'driftLog', 'confirmLog', 'confirmOff', 'outcomes', 'exitPick', 'rideOff', 'sellmeets', 'upGate', 'wideOff']) S.save(k, k === 'autRules' ? { active: [] } : k === 'exitPick' ? null : k.endsWith('Off') || k === 'driftGate' ? {} : []); };
// 후보 기록 (점수판 TEAM): 추격 n1건 xr a1(i) · 나머지 n0건 xr a0(i) (시간 순 번갈아)
const teamRows = (n, a1, a0) => many(n, i => [{ src: 'TEAM', at: 2 * i, rk: { r15: 1.2, pos: 50, rsi: 55 }, xr: a1(i) }, { src: 'TEAM', at: 2 * i + 1, rk: { r15: 0.1, pos: 40, rsi: 50 }, xr: a0(i) }]).flat();
const premOn = () => S.save('preds', teamRows(30, () => -0.5, () => 0.1));

// ── 엔진 (🪝 시험과 같은 틀)
async function engine(px = 1000, o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: true, driftWait: true, minSizePct: 0, splitBuy: false, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.setPx = v => { px = v; };
  return { e, said, logs };
}
const res = (o = {}, pk = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ret30m: 1.5 }, f: { atrPct: 1 }, ...pk },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

// ── F1 · F10: 🪝 추격 대기 값에 산 거래가 🔬 부검 눌림(dip02·dip03) 시험에 한쪽만 들어감
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('F1 🪝 추격 대기로 산 거래(ch)는 부검 눌림 시험·칸에서 뺌 (못 산 추격 대기는 유령이 없어 산 것만 들어가면 눌림이 좋아 보임)', async () => {
  const rule = A.RULES.find(r => r.id === 'dip02');
  const t = { at: new Date(T0 + 3600e3).toISOString(), market: 'KRW-AAA', entry: 998, px0: 1000, t0: T0, dipD: 0.2, ch: 1, why: 'target', pct: 1 };
  const aut = { [A.autKey(t)]: { v: A.AUT.v, base: 0.2, dip: { 0.2: { f: 1, pct: 1 } } } };
  assert.equal(A.testRule(rule, [t], aut).n, 0, '추격 대기로 산 거래는 눌림 시험에 안 씀');
  assert.equal(A.testRule(rule, [{ ...t, ch: undefined }], aut).n, 1, '🔬 부검 눌림으로 산 거래는 예전 그대로');
  // 부검 칸도 안 만듦 (기준 base 는 그대로)
  const bars = many(80, i => ({ t: kst(T0 + i * 60e3), open: 1000, high: 1001, low: 997, close: 1000 }));
  const tr = { ...t, opened: new Date(T0 + 60e3).toISOString(), stopPct0: 0.7, targetPct0: 1.2, pct: 0.1 };
  const a1 = A.autopsyOf(tr, bars, [], 0.18), a0 = A.autopsyOf({ ...tr, ch: undefined }, bars, [], 0.18);
  assert.deepEqual(a1.dip, {}); assert.ok(Object.keys(a0.dip).length > 0); assert.equal(a1.base, a0.base);
  // 엔진: 추격 대기 값에 체결 → 포지션·거래에 ch · 부검 값이 더 깊어(유령 남김) 그 대기로 산 것은 ch 없음
  reset(); premOn();
  const a = await engine(1000);
  await a.e.propose(res());
  a.e.setPx(996);
  assert.equal(await a.e.checkDip(), 'buy');
  assert.equal(a.e.st.positions[0].ch, 1);
  reset(); premOn(); S.save('autRules', { active: ['dip03'] });
  const b = await engine(1000);
  await b.e.propose(res({ plan: { stop_price: 995, target_price: 1010 } })); // 추격 0.25% < 부검 0.3%
  assert.equal(b.e.st.pending.dip.aut, 0.3);
  b.e.setPx(996.5);
  assert.equal(await b.e.checkDip(), 'buy');
  assert.equal(b.e.st.positions[0].ch, undefined, '부검 대기 값(유령도 남기는 쪽)으로 산 것은 예전 그대로');
  // 거래 기록에도 남음
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /\.\.\.\(pos\.dipD \? \{ dipD: pos\.dipD \} : \{\}\), \.\.\.\(pos\.ch \? \{ ch: 1 \} : \{\}\)/);
});

// ── F2 · F12: ⏱ 대기와 합친 🪝 기록(ch)을 ⏱ 판단이 안 읽음
test('F2 ⏱ 쉼·표는 🪝 값에서 기다린 것(ch) 빼고 · ch 는 🪝 값이 실제로 더 낮을 때만', async () => {
  reset();
  const row = (i, o = {}) => ({ at: T0 + i, id: 'w' + i, m: 'KRW-AAA', px: 1003, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.2, now: 0.3, mine: -0.2, diff: -0.5, ...o });
  assert.equal(E.driftOff(T0 + 1e6, many(15, i => row(i, { ch: 1 }))), null, '🪝 값에서 기다린 15건은 ⏱ 쉼 근거 아님');
  assert.equal(E.driftStats(many(15, i => row(i, { ch: 1 }))).n, 0);
  assert.equal(E.driftStats([...many(3, i => row(i, { ch: 1 })), row(9, { diff: 0.4, mine: 0.4, now: 0 })]).diff, 0.4);
  assert.ok(E.driftOff(T0 + 1e6, many(15, i => row(i)))?.until > 0, '회의 가격 대기 15건 손해면 예전처럼 쉼');
  // 엔진: +0.4% 면 회의 가격(1000)이 🪝 값(1000.49)보다 낮아 회의 가격 대기 → ch 없음 (⏱ 이 잼)
  reset(); premOn(); S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });
  const b = await engine(1004);
  assert.equal(await b.e.propose(res()), 'driftwait');
  assert.equal(b.e.st.waits[0].entry, 1000);
  assert.equal(E.driftLog()[0].ch, undefined);
  reset(); premOn(); S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });
  const c = await engine(1002.5);
  assert.equal(await c.e.propose(res()), 'driftwait');
  assert.ok(c.e.st.waits[0].entry < 1000); assert.equal(E.driftLog()[0].ch, 1, '🪝 값이 더 낮아 그 값에서 기다림');
});

// ── F3: 돌파 작전(wbreak)으로 온 매수에 🪝 대기를 또 걺
test('F3 🪝 돌파 대기 작전(via wbreak)으로 온 매수는 이미 기다린 것 → 바로 삼 (대기 두 번 없음)', async () => {
  for (const via of ['wbreak', 'wait']) {
    reset(); premOn();
    const a = await engine(1000);
    assert.equal(await a.e.propose(res({ via })), 'buy', via);
    assert.equal(a.e.st.pending, null, via); assert.equal(a.e.st.positions.length, 1, via);
    assert.equal(E.chaseLog().length, 0, `${via}: 짝도 안 남김`);
  }
});

// ── F4: 📐 방식 고르기로 다른 방식으로 판 거래가 재시뮬 보정(simBias)에 섞임
test('F4 📐 고른 방식(xp)으로 판 거래는 재시뮬 보정에서 뺌 · ⭐ 방식은 예전 그대로 섞음 · 포지션·거래에 xp', async () => {
  const tr = (i, o = {}) => ({ at: new Date(T0 + i * 60e3).toISOString(), market: 'KRW-A' + i, why: 'stop', pct: 0, ...o });
  const ts = [...many(5, i => tr(i)), ...many(5, i => tr(10 + i, { xp: 1, exitStyle: 'long' }))];
  const aut = Object.fromEntries(ts.map(t => [A.autKey(t), { v: A.AUT.v, base: t.xp ? 1 : 0.1 }]));
  assert.equal(A.simBias(ts, aut), 0.1, '고른 방식 거래(재시뮬은 기본 방식)는 뺌');
  assert.equal(A.simBias(ts.map(t => ({ ...t, xp: undefined })), aut), 0.55, '⭐ 방식(xp 없음)은 예전 그대로');
  // 엔진: 📐 이 정한 방식이면 xp
  reset();
  S.save('preds', many(60, i => [0, 1].map(r => { const base = 0.1 * r - 0.2, d = 0.5 + (i % 2 ? 0.1 : -0.1) + (r ? 0.05 : -0.05); return { src: 'TEAM', at: new Date(T0 + i * 2 * 3600e3).toISOString(), market: 'KRW-' + r, total: 3, need: 2, xr: base, xw: 'check', xv: { base, long: base + d, trail: base, loose: base, tl: base } }; })).flat());
  const { scoreNeed } = await import('../../app/js/agents.js');
  const need = scoreNeed('risk_on');
  const a = await engine(1000, { chaseWait: false, driftWait: false });
  await a.e.propose(res({ board: [{ market: 'KRW-AAA', total: need + 0.5 }] }, { sf: { m5: { atrPct: 0.4 } } }));
  const pos = a.e.st.positions[0];
  assert.equal(pos.exitStyle, 'long', a.said.join('\n')); assert.equal(pos.xp, 1);
  await a.e.close(pos, 'stop', 990);
  assert.equal(J.trades().at(-1).xp, 1, '거래 기록에도');
  const b = await engine(1000, { chaseWait: false, driftWait: false, exitPick: false });
  await b.e.propose(res({ board: [{ market: 'KRW-AAA', total: need + 0.5 }] }, { sf: { m5: { atrPct: 0.4 } } }));
  assert.equal(b.e.st.positions[0].xp, undefined); assert.equal(b.e.st.positions[0].exitStyle, undefined, '⚙ 끔 = 예전 그대로');
  S.save('preds', []); S.save('exitPick', null);
});

// ── F5: 📡 넓힌 감시 신호(w)가 🚧 문턱 기준 학습에 섞이고 예전 기록을 밀어냄
test('F5 📡 넓힌 감시 기록(w)은 문턱 기준 학습·표에 안 섞이고 예전 목록 300건을 안 밀어냄', () => {
  reset();
  for (let i = 0; i < 300; i++) U.logUpGate({ at: T0 + i, m: 'KRW-B' + i, kind: 'upbit', ok: i % 2 === 0, px: 1 });
  for (let i = 0; i < 200; i++) U.logUpGate({ at: T0 + 1000 + i, m: 'KRW-W' + i, kind: 'upbit', ok: i % 2 === 0, px: 1, w: 1 });
  const l = U.upGateLog();
  assert.equal(l.filter(e => !e.w).length, 300, '예전 목록 신호 300건 그대로');
  assert.equal(l.filter(e => e.w && e.ok).length, 40); assert.equal(l.filter(e => e.w && !e.ok).length, 60);
  // 호가 차이만으로 막힌 넓힌 신호 15건이 잘 됐어도 기준(0.25%) 안 올림 · 이유별 완화도 같음
  const sp = many(15, i => ({ at: T0 + i, kind: 'upbit', m: 'KRW-X' + i, px: 1, ok: false, tags: ['spread'], why: ['호가 차이 넓음 (0.28%)'], info: { spread: 0.28 }, ret: 1, w: 1 }));
  assert.equal(U.spreadMaxOf(sp, 0.18, 'upbit').max, 0.25);
  assert.equal(U.spreadMaxOf(sp.map(e => ({ ...e, w: undefined })), 0.18, 'upbit').max, 0.3, '예전 목록 신호면 예전처럼 올림');
  const nz = many(15, i => ({ at: T0 + i, kind: 'upbit', m: 'KRW-N' + i, px: 1, ok: false, tags: ['noise'], info: { noise: 52 }, ret: 1, w: 1 }));
  assert.equal(U.looseOf('noise', nz, 0.18, 'upbit').loosened, false);
  assert.equal(U.looseOf('noise', nz.map(e => ({ ...e, w: undefined })), 0.18, 'upbit').loosened, true);
  // 🚧 표: 기본은 예전 목록 신호만 · {w:1} 은 넓힌 신호만
  const mix = [{ kind: 'upbit', ok: true, ret: 1, px: 1 }, { kind: 'upbit', ok: true, ret: -1, px: 1, w: 1 }];
  assert.equal(U.upGateStats(mix, 0.18, 'upbit').pass.n, 1); assert.equal(U.upGateStats(mix, 0.18, 'upbit').pass.avg, 1);
  assert.equal(U.upGateStats(mix, 0.18, 'upbit', { w: 1 }).pass.avg, -1);
  S.save('upGate', []);
});

// ── F6: 🚧 문턱 꺼짐인데 넓혀서 거를 곳 없이 신호
const ob = (market, sp) => ({ market, orderbook_units: [{ ask_price: 1000 * (1 + sp / 100), bid_price: 1000, ask_size: 5, bid_size: 5 }] });
const pollsOf = (now, hv) => [{ at: now - 30 * 60e3, acc: Object.fromEntries(Object.keys(hv).map(m => [m, 0])), px: {} }, { at: now, acc: Object.fromEntries(Object.entries(hv).map(([m, v]) => [m, v / 2])), px: {} }];
test('F6 📡 🚧 선행 신호 문턱이 꺼져 있으면 넓히지 않음 (조사도 안 함) · 켜져 있으면 예전처럼 넓힘', async () => {
  reset(); _resetUpbit(); _resetBinance();
  const { e } = await engine(1000, { relayIP: '' }), now = Date.now();
  delete e.cfg.wideWatch;
  e.st.watch = { at: now, coins: [{ m: 'KRW-EEE' }] }; e.st.upBlock = {};
  e.api.orderbook = async ms => [].concat(ms).map(m => ob(m, 0.1));
  e.polls = pollsOf(now, { 'KRW-AAA': 5e8 });
  e.up = new UpbitLead(); e.up.markets = new Set(['KRW-BTC', 'KRW-AAA', 'KRW-EEE']); e.up.marketsAt = now;
  e.cfg.upGate = true;
  assert.ok(await e.wideSurvey(now));
  assert.deepEqual(e.wideFor('upbit', ['KRW-EEE', 'KRW-BTC'], m => e.up.markets.has(m), UPBIT.maxMarkets, now).extra, ['KRW-AAA'], '켜짐: 예전처럼');
  e.cfg.upGate = false;
  const r = e.wideFor('upbit', ['KRW-EEE', 'KRW-BTC'], m => e.up.markets.has(m), UPBIT.maxMarkets, now);
  assert.deepEqual(r.extra, [], '문턱 꺼짐: 예전 목록만'); assert.deepEqual(r.base, ['KRW-EEE', 'KRW-BTC']);
  assert.equal(await e.wideSurvey(now), null); assert.equal(e.wideSv, null);
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /this\.cfg\.wideWatch !== false && this\.cfg\.upGate !== false && \(this\.cfg\.upbit !== false/, '5분 조사도 문턱 꺼짐이면 안 함');
});

// ── F7: 산 거래 10건 대 10건 평균만으로 🪝 켬
test('F7 🪝 켜는 근거는 확실할 때만 (t ≤ −2 · 앞뒤 절반 모두) · 끄는 근거(안 나쁨)는 예전 그대로', () => {
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'dry', style: 'scalp' };
  reset();
  // 후보 기록: 추격이 평균은 낮지만 잡음이 큼 (t ≈ −0.8) → 켜지 않음 (예전엔 평균만 보고 켬)
  const noisy = teamRows(30, i => -0.1 + (i % 2 ? 2 : -2), i => 0.1 + (i % 2 ? 2 : -2));
  const g = E.chaseGate(cfg, T0, { preds: noisy, list: [], ts: [] });
  assert.equal(g.on, false); assert.equal(g.none, 1); assert.match(g.why, /더 나쁘지만 t -?[\d.]+ · 앞뒤 절반 확인 전/);
  const pr = E.chasePremise(noisy);
  assert.equal(pr.ok, true); assert.ok(pr.t > -2, String(pr.t));
  // 산 거래 10건 대 10건 (잡음 큼) → 근거 없음
  const tr = (i, sit, pct) => ({ at: new Date(T0 + i * 60e3).toISOString(), mode: 'dry', market: 'KRW-AAA', sit, pct });
  const ts = many(10, i => [tr(2 * i, ['surge'], -0.3 + (i % 2 ? 2 : -2)), tr(2 * i + 1, ['breakout'], 0.1 + (i % 2 ? 2 : -2))]).flat();
  assert.equal(E.chaseGate(cfg, T0, { preds: [], list: [], ts }).on, false);
  // 앞 절반만 크게 나쁘고 뒤 절반은 추격이 더 나음 → t 는 넘어도 안 켬
  const ts2 = many(20, i => [tr(2 * i, ['surge'], i < 10 ? -1.5 : 0.3), tr(2 * i + 1, [], 0.1)]).flat();
  assert.equal(E.chaseGate(cfg, T0, { preds: [], list: [], ts: ts2 }).on, false);
  const tp = E.chaseTradePrem(ts2, 'dry');
  assert.ok(tp.ok && tp.t <= -2, JSON.stringify(tp)); assert.equal(tp.sig, false);
  // 확실하면 켬 · 전제가 틀리면(안 나쁨) 예전처럼 끔
  assert.equal(E.chaseGate(cfg, T0, { preds: teamRows(30, i => -0.5 + (i % 2 ? 0.2 : -0.2), i => 0.1 + (i % 2 ? 0.2 : -0.2)), list: [], ts: [] }).on, true);
  assert.equal(E.chaseGate(cfg, T0, { preds: teamRows(30, () => 0.2, () => 0.1), list: many(15, i => ({ at: i, df: [0.5, 0.5, 0.5], fl: 7, now: 0 })) }).premise, 1);
});

// ── F8: 🏃 5분봉 0.3% 추적을 저가 먼저로 세면 낙관적 → 📐 가 아무 이득 없는 더 들고 가기를 고름
const B = (o, l, h, c) => ({ open: o, low: l, high: h, close: c });
// 엔진 그대로 (봉 안 순서 시가 → 고가 → 저가 → 종가): checkExit + normalize(LET_RUN) + keepPlan
function engineHF(entry, bars, stopPct, targetPct) {
  const stop = entry * (1 - stopPct / 100);
  const pos = { entry, stop, initStop: stop, target: entry * (1 + targetPct / 100), openedAt: T0, scalp: true, ...styleFields('ride') };
  for (let j = 0; j < bars.length; j++) {
    const b = bars[j], pts = [b.open, b.high, b.low, b.close], ticks = [b.open];
    for (let s = 1; s < pts.length; s++) for (let i = 1; i <= 400; i++) ticks.push(pts[s - 1] + (pts[s] - pts[s - 1]) * i / 400);
    for (let i = 0; i < ticks.length; i++) {
      const px = ticks[i], now = T0 + (j * SCALP.barMin + SCALP.barMin * (i + 1) / ticks.length) * 60e3, w = checkExit(pos, px, { phase: 'trade' }, { feePct: 0, slippagePct: 0 }, now);
      if (w === 'stop' || w === 'scalptime' || w === 'scalpmax') return (px / entry - 1) * 100;
      if (w === 'target') { const a = normalize({ decision: 'LET_RUN' }, 'target', pos, px); if (a.act !== 'run') return (px / entry - 1) * 100; methods.keepPlan.call(null, pos, a, px); pos.ride = 1; }
    }
  }
  return null;
}
// 시간 0 무작위 길 (10초 시세, 봉 안 길까지 앎) → 5분봉 · 진짜 값(시세마다 같은 규칙)
function tickTruth(px, sp, tp, ride) {
  const e = px[0], hi = e * (1 + tp / 100), beAt = e * (1 + sp / 100), trail0 = Math.max(0.3, Math.min(0.8, sp / 2)), per = 6;
  let stop = e * (1 - sp / 100), checked = false, peak = 0, riding = false, tr = trail0;
  for (let i = 1; i < px.length; i++) {
    const p = px[i], min = i / per;
    if (p <= stop) return (p / e - 1) * 100;
    if (!riding && p >= hi) { if (!ride) return (p / e - 1) * 100; riding = checked = true; tr = SELL.runTrailPct; peak = p; stop = Math.max(stop, hi * (1 - SELL.runLockPct / 100), p * (1 - tr / 100)); continue; }
    if (checked) { peak = Math.max(peak, p); stop = Math.max(stop, peak * (1 - tr / 100)); } else if (min === 20) { if (p < e) return (p / e - 1) * 100; checked = true; peak = p; stop = Math.max(stop, p >= e ? e : stop, p * (1 - tr / 100)); } else if (p >= beAt && stop < e) stop = e;
    if (min >= 60) return (p / e - 1) * 100;
  }
  return (px.at(-1) / e - 1) * 100;
}
function zeroPath(volMin = 0.4) {
  const sd = volMin / 100 / Math.sqrt(6), px = [100];
  for (let i = 1; i <= 360; i++) px.push(px[i - 1] * (1 + sd * gauss()));
  return { px, bars: many(12, b => { const xs = px.slice(b * 30, b * 30 + 31); return B(xs[0], Math.min(...xs), Math.max(...xs), xs.at(-1)); }) };
}
test('F8 🏃 더 들고 가기 채점은 아래쪽 한계 (목표가 봉부터 봉 안에서 고가 먼저 = 엔진이 고가 뒤 저가를 본 경우와 같음)', () => {
  const E0 = 1000, SP = 0.6, TP = 1.2, LOCK = 1012 * (1 - SELL.runLockPct / 100);
  // 목표가 봉: 1012 닿고 잠근 선(1008.96) 아래 1008 까지 → 종가 1011 · 그 뒤 계속 오름
  const p1 = [B(1000, 999, 1004, 1003), B(1003, 1008, 1012, 1011), ...many(10, i => B(1011 + 2 * i, 1010.5 + 2 * i, 1013 + 2 * i, 1013 + 2 * i))];
  const hf1 = engineHF(E0, p1, SP, TP);
  assert.ok(Math.abs(hf1 - (LOCK / E0 - 1) * 100) < 0.01, String(hf1));
  assert.ok(Math.abs(AN.exitStyles(E0, p1, SP, TP, 0).ride - hf1) < 0.01, `xv.ride ${AN.exitStyles(E0, p1, SP, TP, 0).ride} = 엔진(고가 먼저) ${hf1}`);
  assert.ok(AN.exitWhy(E0, p1, SP, TP, { ride: true }).r > hf1 + 0.5, '저가 먼저(🔍 카드 위쪽 범위)는 더 들고 감');
  // 그 뒤 봉: 고가 1020 → 저가 1016.5 (최고가 −0.3% = 1016.94 아래, 예전 잠근 선 위)
  const p2 = [B(1000, 999, 1004, 1003), B(1003, 1010, 1012, 1011), B(1011, 1016.5, 1020, 1019), ...many(9, i => B(1019 + i, 1018.5 + i, 1021 + i, 1021 + i))];
  const hf2 = engineHF(E0, p2, SP, TP);
  assert.ok(Math.abs(hf2 - (1020 * (1 - SELL.runTrailPct / 100) / E0 - 1) * 100) < 0.01, String(hf2));
  assert.ok(Math.abs(AN.exitStyles(E0, p2, SP, TP, 0).ride - hf2) < 0.01);
  // 시간 0 무작위 세계: 목표가 닿은 줄의 (더 들고 가기 − 기본) 평균이 진짜(10초 시세)보다 크지 않음 (저가 먼저는 큼)
  seed = 77;
  let n = 0, sLo = 0, sLow = 0, sTrue = 0;
  for (let k = 0; k < 1500; k++) {
    const { px, bars } = zeroPath(0.4), x = AN.exitStyles(100, bars, 1, 1.5, 0.18);
    if (AN.exitWhy(100, bars, 1, 1.5, { rt: 0.18 }).why !== 'target') continue;
    n++; sLo += x.ride - x.base; sLow += AN.exitWhy(100, bars, 1, 1.5, { rt: 0.18, ride: true }).r - 1.5; sTrue += tickTruth(px, 1, 1.5, true) - tickTruth(px, 1, 1.5, false);
  }
  assert.ok(n > 300, String(n));
  assert.ok(sLo / n <= sTrue / n + 0.02, `xv.ride − base ${(sLo / n).toFixed(3)} ≤ 진짜 ${(sTrue / n).toFixed(3)}`);
  assert.ok(sLow / n > sTrue / n + 0.05, `저가 먼저는 낙관적 ${(sLow / n).toFixed(3)}`);
});
test('F8 📐 이득 없는 세계(시간 0 무작위 길)에서 🏃 더 들고 가기를 고르지 않음 (예전 채점이면 자주 고름)', () => {
  seed = 9;
  const row = i => { for (;;) { const { bars } = zeroPath(0.4), x = AN.exitWhy(100, bars, 1, 1.5, { rt: 0.18 }); if (x.why !== 'target') continue; return { src: 'TEAM', at: new Date(T0 + i * 2 * 3600e3).toISOString(), market: 'KRW-A', total: 1, need: 2, xr: x.r - 0.18, xw: 'target', xrd: AN.exitWhy(100, bars, 1, 1.5, { rt: 0.18, ride: true, lo: true }).r - 0.18 }; } };
  let picks = 0; const R = 60;
  for (let r = 0; r < R; r++) if (XB.exitPick(many(40, row)).pick === 'ride') picks++;
  assert.ok(picks / R <= 0.05, `${picks}/${R}`);
});

// ── F9: 같은 코인이 이웃 회의에 또 나오고 장 흐름이 이어지면 회의 묶음 t 가 부풀어 잘못 고름
const K4 = ['long', 'trail', 'loose', 'ride'];
function persistWorld(m, { persist = 0.6, sdC = 0.5, sdM = 0.3, sdR = 0.3, rho = 0 } = {}) {
  const out = []; let prev = [], mk = Object.fromEntries(K4.map(k => [k, 0]));
  for (let i = 0; i < m; i++) {
    mk = Object.fromEntries(K4.map(k => [k, rho * mk[k] + Math.sqrt(1 - rho * rho) * gauss() * sdM]));
    const n = 1 + Math.floor(rnd() * 3), cur = [];
    for (let r = 0; r < n; r++) {
      let c = prev.length && rnd() < persist ? prev[Math.floor(rnd() * prev.length)] : null;
      if (!c || cur.includes(c)) c = { g: Object.fromEntries(K4.map(k => [k, gauss() * sdC])) };
      cur.push(c);
      const base = gauss() * 0.8, xr = 1 + gauss() * 0.3, v = k => base + mk[k] + c.g[k] + gauss() * sdR;
      out.push({ src: 'TEAM', at: new Date(T0 + i * 15 * 60e3).toISOString(), market: 'KRW-' + r, total: 3, need: 2, xr, xw: 'target', xv: (o => ({ ...o, tl: o.trail }))({ base, long: v('long'), trail: v('trail'), loose: v('loose') }), xrd: xr + mk.ride + c.g.ride + gauss() * sdR });
    }
    prev = cur;
  }
  return out;
}
test('F9 📐 아무 차이 없는 세계(코인 이어짐 · 장 흐름 이어짐, 15분마다 회의)에서 잘못 고르는 비율 ≤ 5%', () => {
  for (const [cfg, m] of [[{ persist: 0.5, rho: 0.5 }, 480], [{ persist: 0.7 }, 240]]) {
    seed = 21;
    let bad = 0; const N = 150;
    for (let i = 0; i < N; i++) if (XB.exitPick(persistWorld(m, cfg)).pick !== 'base') bad++;
    assert.ok(bad / N <= 0.05, `${JSON.stringify(cfg)} 회의 ${m}번: ${bad}/${N}`);
  }
});

// ── F11: 산 시각이 든 1분봉의 저가(사기 전)로 '바로 샀다면' 쪽만 손절
test('F11 🪝·⏱ 짝 채점: 산 시각 전 저가(그 1분봉 안)로 바로 산 쪽을 손절하지 않음', () => {
  const at = T0 + 40e3; // 00:00:40 에 1000원 (그 봉은 984에서 시작해 급등)
  const bars = [...many(10, i => ({ t: kst(T0 - (10 - i) * 60e3), open: 984, high: 985, low: 983, close: 984 })), { t: kst(T0), open: 984, high: 1001, low: 983, close: 1000 }, ...many(4, i => ({ t: kst(T0 + (1 + i) * 60e3), open: 1000, high: 1003, low: 999, close: 1002 })), ...many(100, i => ({ t: kst(T0 + (5 + i) * 60e3), open: 1002, high: 1016, low: 1001, close: 1015 }))];
  const s = E.scoreChase({ at, m: 'KRW-AAA', px0: 1000, stopPct: 1, targetPct: 1.5, rt: 0.23 }, bars, 0.18);
  assert.equal(s.now, 1.27, `바로 샀다면 목표 +1.5% − 0.23% (예전: 사기 전 저가 983으로 손절) ${s.now}`);
  const d = E.scoreDrift({ at, m: 'KRW-AAA', px: 1000, stopPct: 1, targetPct: 1.5, rt: 0.23 }, bars, 0.18);
  assert.equal(d.now, 1.27, '⏱ 짝도 같은 방식');
  assert.deepEqual(E.nowBars(bars, 1000, T0).map(b => b.low), bars.map(b => b.low), '봉이 산 시각에 딱 시작하면 그대로');
});

// ── F13: 📡 카드 숫자와 표가 다른 비용 기준 (widewatch.test 의 wideLine 시험이 같은 기준 · 여기선 원천)
test('F13 📡 카드 줄은 🚧 표와 같은 함수(upGateStats, 호가 뺌 · 왕복 비용 넘은 비율)로', () => {
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /upGateStats\(undefined, rt, kk, \{ w: 1 \}\)/);
  assert.match(main, /아래 표는 예전 목록 신호만/);
});

// ── F14: 쉼 상태에 한글 문장 저장
test('F14 🪝·🏃 쉼 상태는 숫자만 (작은 ASCII) · 문장은 보여 줄 때', () => {
  reset();
  const now = T0 + 1e7;
  const off = E.chaseOff(now, many(15, i => ({ at: i, m: 'KRW-A', df: [-0.2, -0.1, -0.3], fl: 7, now: 0 })));
  assert.ok(off.until > now); assert.match(off.why, /가장 나은 깊이\(0.5배\)로 기다려도 바로 사기보다 평균 -0.10%p 손해/);
  const st = JSON.stringify(S.load('chaseOff', {}));
  assert.ok(ascii(st), st); assert.deepEqual(Object.keys(S.load('chaseOff', {})).sort(), ['avg', 'f', 'n', 'until']);
  assert.match(E.chaseOff(now + 1, []).why, /짝 15건/, '쉬는 동안도 문장은 만들어 보여 줌');
  const tr = (i, ex) => ({ at: new Date(now - (40 - i) * 3600e3).toISOString(), market: 'KRW-A', entry: 1000, exit: ex, pct: 0, ride: 1, tgtPct: 1.2 });
  const r = XB.rideOff(now, many(10, i => tr(i, 1010)));
  assert.ok(r.until > now); assert.match(r.why, /최근 10번 더 들고 간 거래가 목표가에 판 것보다 평균 -0.20%p/);
  const rs = JSON.stringify(S.load('rideOff', {}));
  assert.ok(ascii(rs), rs); assert.deepEqual(Object.keys(S.load('rideOff', {})).sort(), ['avg', 'n', 'until']);
  reset();
});
