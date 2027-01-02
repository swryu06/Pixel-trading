// v161 검증 뒤 고침 (지적 13건): 각 테스트는 고치기 전 코드에서 실패함
//  ⏱ 맛보기·대기 자리 · 🛟 beTune·BE+ 관문(중간값·켜고 끄는 문턱 따로) · 📏 회의 전 유령·탐색·태그 · 👻 유령 실제 비용 · ⏱ 짝 보정
//  🧪 정직한 시험(예전 절반 시험 + 새 거래로 한 번 더 · 같은 코인 묶음) · 🔁 re60 내림 · ✋ 같은 코인 거듭 관망 묶음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from '../../app/js/autopsy.js';
import * as E from '../../app/js/entry.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
import { simTrade } from '../../app/js/backtest.js';
import { normCandles } from '../../app/js/ta.js';

const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = ms => new Date(ms).toISOString();
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const M = 60e3;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const cfg = { ...DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05 };

// ── 엔진 (driftwait·sprskip 테스트와 같은 틀)
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  return { e, said };
}
const res = (o = {}, pk = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 }, ...pk },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const driftOn = () => { S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } }); S.save('driftOff', {}); S.save('driftLog', []); S.save('journal', []); };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⏱ 맛보기 크기 매수(확신이 기준보다 조금 낮음)는 회의 중 올라도 대기 작전으로 안 바꿈 → 예전처럼 맛보기 크기 (대기 작전은 확신을 기준으로 채워 평소 크기로 샀음)', async () => {
  driftOn();
  const a = await engine(1004), need = a.e.needConf();
  assert.equal(await a.e.propose(res({ ace: { decision: 'BUY', confidence: need - 3 } })), 'probe');
  assert.equal(a.e.st.waits.length, 0); assert.equal(E.driftLog().length, 0);
  assert.equal(a.e.st.positions[0].probe, true);
  // 같은 오름이라도 확신이 기준 위면 기다림 (기능은 그대로)
  const b = await engine(1004);
  assert.equal(await b.e.propose(res()), 'driftwait');
});

test('⏱ 대기 자리(3개)가 AI 작전으로 차 있으면 회의 중 오른 코인 대기가 밀어내지 않음 · 넘치면 dw 부터 접음', async () => {
  driftOn();
  const bo = i => ({ market: `KRW-B${i}`, name: `비${i}`, kind: 'breakout', entry: 1000, setAt: Date.now() - i, expiresAt: Date.now() + 60 * M, scalp: true });
  const a = await engine(1004);
  a.e.st.waits = [bo(1), bo(2), bo(3)];
  assert.equal(await a.e.propose(res()), 'buy', '자리가 없으면 예전처럼 삼');
  assert.deepEqual(a.e.st.waits.map(w => w.market), ['KRW-B1', 'KRW-B2', 'KRW-B3']);
  const { trimWaits } = await import('../../app/js/engine.js');
  assert.deepEqual(trimWaits([bo(1), { ...bo(4), dw: 'x' }, bo(2), { ...bo(5), dw: 'y' }]).map(w => w.market), ['KRW-B1', 'KRW-B2', 'KRW-B5']);
  assert.deepEqual(trimWaits([bo(1), bo(2), bo(3), bo(4)]).map(w => w.market), ['KRW-B2', 'KRW-B3', 'KRW-B4'], 'dw 가 없으면 예전(오래된 것부터)과 같음');
});

test('🛟 beTune 앞 2/3·최근 1/3 확인은 예전 시험에 더하는 조건 (예전엔 1R인데 0.5R을 고르는 일 없음)', () => {
  const m = {};
  for (let i = 0; i < 60; i++) m['k' + String(i).padStart(3, '0')] = { m: E.BE.m, 0.5: -0.1 + (i < 40 ? 0.035 : 0), 0.6: -0.1, 0.7: -0.1, 0.8: -0.1, 1: -0.1 };
  assert.equal(E.beTune(m).r, 1, '전체 평균 차이 +0.023 < 0.03');
  assert.equal(E.beTune(m, { hold: true }).r, 1);
  // 앞 2/3 에서 고른 시점이 전체 시험과 다르면 1R
  const m2 = {};
  for (let i = 0; i < 60; i++) m2['k' + String(i).padStart(3, '0')] = { m: E.BE.m, 0.5: i < 40 ? 0.2 : -0.2, 0.6: 0.1, 0.7: 0, 0.8: 0, 1: 0 };
  assert.equal(E.beTune(m2).r, 0.6);
  assert.equal(E.beTune(m2, { hold: true }).r, 1);
});

// 그림자 짝 (키 = 판 시각 순)
const pairs = rows => Object.fromEntries(rows.map((r, i) => ['2026-12-19T0' + String(i).padStart(2, '0') + 'KRW-A', { m: E.BE.m, 1: r[0], cur: r[0], plus: r[1] }]));
const GOOD = many(15, i => (i % 5 === 0 ? [-0.1, 0.12] : [0.5, 0.5]));
const beCfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, bePlus: true };

test('🚦 BE+ 실전 확인은 중간값: 큰 밀림 몇 번에 평균만 마이너스면 안 끔 (선을 밀림 중간값으로 정하니까)', () => {
  S.save('bePlusOff', {}); S.save('bePlusSt', {});
  const now = Date.parse('2026-12-20T00:00:00Z');
  const be = pct => ({ at: '2026-12-19T10:00:00Z', mode: 'live', why: 'stop', be: 1, bl: 0.31, pct });
  const live = [...many(9, () => be(0.03)), ...many(6, () => be(-0.2))]; // 평균 −0.062 · 중간값 +0.03
  const g = E.bePlusGate(beCfg, live, pairs(GOOD), now);
  assert.equal(g.on, true, g.why); assert.equal(g.liveMed, 0.03); assert.equal(g.liveAvg, -0.062);
  assert.equal(S.load('bePlusOff', {}).until, undefined);
  const bad = [...many(7, () => be(0.03)), ...many(8, () => be(-0.02))];
  assert.equal(E.bePlusGate(beCfg, bad, pairs(GOOD), now).on, false, '절반 넘게 손실이면 3일 쉼');
  S.save('bePlusOff', {}); S.save('bePlusSt', {});
});

test('🚦 BE+ 관문은 켜고 끄는 문턱이 다름: 켠 뒤엔 전체로 수익이 확실히 줄거나(t ≤ −1) 승률이 안 오를 때만 끔', () => {
  S.save('bePlusOff', {}); S.save('bePlusSt', {});
  assert.equal(E.bePlusGate(beCfg, [], pairs(GOOD)).on, true);
  // 최근 1/3 에서 한 번 크게 짐: 켜기 전이면 안 켜지만, 켠 뒤엔 전체 t −0.5 라 유지 (0 근처에서 자꾸 켰다 껐다 안 함)
  const late = GOOD.map((r, i) => (i === 11 ? [0.3, -1.2] : r));
  const g = E.bePlusGate(beCfg, [], pairs(late));
  assert.equal(g.on, true, g.why); assert.ok(g.t > -1 && g.all.d < 0, String(g.t));
  // 확실히 나빠짐: 6번 −0.3 (본전 정리 3번 +0.22) → 평균 −0.076 · t −1.4 → 끔
  const harm = many(15, i => (i % 5 === 0 ? [-0.1, 0.12] : i % 2 ? [0.5, 0.2] : [0.5, 0.5]));
  const h = E.bePlusGate(beCfg, [], pairs(harm));
  assert.equal(h.on, false); assert.match(h.why, /수익이 줄어/);
  assert.equal(E.bePlusGate(beCfg, [], pairs(late)).on, false, '꺼진 뒤엔 다시 앞 2/3·최근 1/3 기준으로 켬');
  // 승률이 안 오름 → 끔
  assert.equal(E.bePlusGate(beCfg, [], pairs(GOOD)).on, true);
  assert.equal(E.bePlusGate(beCfg, [], pairs(many(15, () => [0.5, 0.5]))).on, false);
  S.save('bePlusSt', {});
});

test('📏 회의 전 점검은 4번에 1번 회의로 보냄 (유령 없음) · 기준 올림은 회의가 고른 뒤 막힌 유령으로만 (회의 전 유령은 늘 나빠 보임)', async () => {
  for (const k of ['sprGate', 'journal']) S.save(k, k === 'journal' ? [] : {}); S.save('sprGhost', []);
  S.save('sprGate', { dry: { cut: 0.25, at: Date.now() - 1000, why: 'x' } });
  const a = await engine();
  const pk = i => ({ ...res({}, { market: `KRW-P${i}`, book: { spreadPct: 0.3 } }).pick });
  const out = [1, 2, 3, 4].map(i => a.e.preVeto(pk(i)));
  assert.deepEqual(out.map(x => x?.kind ?? null), ['spr', 'spr', 'spr', null]);
  assert.equal(S.load('sprGhost', []).length, 3); assert.ok(S.load('sprGhost', []).every(g => g.pre === 1));
  // 기준 조정: 회의 전 유령 20건이 이겨도 그대로 · 회의가 고른 뒤 막힌 유령 20건이면 올림
  const at0 = T0;
  S.save('sprGate', { dry: { cut: 0.25, at: at0, why: 'x' } });
  const kept = many(10, i => ({ at: iso(at0 + (60 + i) * M), mode: 'dry', market: 'KRW-AAA', pct: i < 4 ? 0.5 : -0.3, spR: 0.05 }));
  const gh = pre => many(20, i => ({ at: at0 + (i + 1) * 1000, market: 'KRW-B', type: 'spr', kind: 'entry', mode: 'dry', pct: 0.1, ...(pre ? { pre: 1 } : {}) }));
  assert.equal(E.sprGate(cfg, at0 + 1e6, { ts: kept, gs: gh(true) }).cut, 0.25);
  assert.equal(E.sprGate(cfg, at0 + 2e6, { ts: kept, gs: gh(false) }).cut, 0.35);
  S.save('sprGate', {});
});

test('📏 호가÷손절 태그는 AI 교훈·회상에 쓰는 상황 태그에 안 넣음 · ⚠ 바로 손절 카드는 체결 때 잰 spR 로 줄을 만듦', async () => {
  for (const k of ['sprGate', 'journal']) S.save(k, k === 'journal' ? [] : {});
  const a = await engine();
  assert.equal(await a.e.propose(res({}, { book: { spreadPct: 0.3 } })), 'buy');
  assert.deepEqual(a.e.st.positions[0].sit, []);
  assert.deepEqual(J.sitTags({ sf: { ret30m: 2 } }, { wide: true }), ['surge']);
  const tr = (i, spR, quick) => ({ at: iso(T0 + i * M), mode: 'dry', market: 'KRW-A', scalp: true, holdMin: quick ? 3 : 30, why: quick ? 'stop' : 'target', pnl: quick ? -100 : 100, pct: quick ? -0.7 : 1, sit: [], spR });
  S.save('journal', [...many(8, i => tr(i, 0.3, i < 6)), ...many(8, i => tr(10 + i, 0.05, i < 1))]);
  const q = J.quickStops('dry'), w = q.rows.find(r => r.k === 'wide_spread');
  assert.equal(w.n, 8); assert.equal(w.q, 6);
  assert.ok(!q.danger.includes('wide_spread'), '크기 줄이기(⚠)엔 안 씀');
  S.save('journal', []);
});

test('👻 ⚙ ghostCost: 부검·보호 유령도 그 코인 실제 왕복 비용 (📏 유령과 같은 값) · 끄면 예전 그대로', async () => {
  for (const k of ['autopsy', 'autRules']) S.save(k, {}); for (const k of ['sprGhost', 'autGhost', 'protGhost']) S.save(k, []);
  assert.equal(DEFAULT_SETTINGS.ghostCost, true);
  assert.match(readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'), /<select name="ghostCost">/);
  assert.match(readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8'), /c\.ghostCost = f\.elements\.ghostCost\.value !== 'false'/);
  const now = T0 + 600 * M, sp = 0.2;
  const ts = many(5, i => ({ at: iso(T0 + i * 3600e3), market: 'KRW-AAA', mode: 'dry', entry: 1000, pct: -0.5, why: 'stop', sp }));
  const aut = Object.fromEntries(ts.map(t => [A.autKey(t), { k: A.autKey(t), at: t.at, base: -0.4, v: A.AUT.v }]));
  S.save('autopsy', aut);
  const g0 = { at: now - 70 * M, market: 'KRW-AAA', price: 1000, stopPct: 0.7, targetPct: 1.2, mode: 'dry' };
  const put = () => { S.save('autGhost', [{ ...g0, kind: 'skip', ent: { spread: sp } }]); S.save('protGhost', [{ ...g0, kind: 'protect', type: 'cool' }]); S.save('sprGhost', [{ ...g0, kind: 'entry', type: 'spr', sp }]); };
  const bars = many(70, i => ({ candle_date_time_kst: kst(g0.at + i * M), opening_price: 1000, high_price: 1000 + i * 0.3, low_price: 999.5 + i * 0.3, trade_price: 1000 + i * 0.3, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
  const api = { candles: async () => bars }, cost = { fee2: 2 * cfg.feePct, rtOf: (m, x) => J.roundTrip(cfg, m, x) };
  put(); await A.autopsyRun(api, ts, 0.18, { now, wait: 0, mode: 'dry', cost });
  const flat = S.load('autGhost', [])[0].pct, flatP = S.load('protGhost', [])[0].pct, real = S.load('sprGhost', [])[0].pct;
  assert.equal(flat, flatP); assert.equal(+(real - flat).toFixed(3), -0.15, '끄면 예전 (평평한 비용)');
  put(); await A.autopsyRun(api, ts, 0.18, { now, wait: 0, mode: 'dry', cost, ghostCost: true });
  assert.equal(S.load('autGhost', [])[0].pct, real, '부검 유령: 매수 때 호가 차이(ent.spread)로 📏 유령과 같은 비용');
  assert.equal(S.load('protGhost', [])[0].pct, real, '보호 유령: 호가 차이를 모르면 보정에 쓴 거래들의 평균 호가 차이(0.2)');
  assert.ok(real < flatP, '매수 쪽 비용만큼 낮아짐');
  for (const k of ['sprGhost', 'autGhost', 'protGhost']) S.save(k, []); S.save('autopsy', {});
});

// 1분봉: at 부터 분마다 +0.3원
const raw = (at, n = 140, p0 = 1000, d = 0.3) => many(n, i => ({ candle_date_time_kst: kst(at + i * M), opening_price: p0 + i * d, high_price: p0 + (i + 1) * d, low_price: p0 + i * d - 0.2, trade_price: p0 + (i + 1) * d, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
test('⏱ 짝 채점도 유령과 같은 재시뮬 보정을 뺌 (못 산 쪽 0 과 견줄 때 바로 샀다면이 낙관적이지 않게)', async () => {
  const at = T0, rt = 0.18, e = { at, id: 'd1', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23 };
  const bars = normCandles(raw(at - 10 * M));
  const s0 = E.scoreDrift(e, bars, rt), s1 = E.scoreDrift(e, bars, rt, 0.1);
  assert.equal(s1.now, +(s0.now - 0.1).toFixed(3)); assert.equal(s1.mine, 0); assert.equal(s1.diff, +(-s1.now).toFixed(3));
  const f = { ...e, buyAt: at + 5 * M, buyPx: 1000 }, f0 = E.scoreDrift(f, bars, rt), f1 = E.scoreDrift(f, bars, rt, 0.1);
  assert.equal(f1.mine, +(f0.mine - 0.1).toFixed(3)); assert.equal(f1.diff, f0.diff, '둘 다 산 경우 차이는 그대로');
  // 엔진 그림자 채점: 부검 기록으로 잰 보정(costBias)을 씀
  S.save('driftGate', {}); S.save('driftOff', {}); S.save('driftLog', []);
  const ts = many(5, i => ({ at: iso(Date.now() - (300 - i * 10) * M), market: 'KRW-AAA', mode: 'dry', entry: 1000, pct: -0.5, why: 'stop', sp: 0.2 }));
  const aut = Object.fromEntries(ts.map(t => [A.autKey(t), { k: A.autKey(t), at: t.at, base: -0.4, v: A.AUT.v }]));
  S.save('autopsy', aut); S.save('journal', ts);
  const at2 = Date.now() - 80 * M;
  E.logDrift({ at: at2, id: 'dw2', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23 });
  const b = await engine(1000);
  b.e.api.candles = async () => raw(at2 - 10 * M);
  await b.e.shadowScore(Date.now());
  const gb = A.costBias(ts, rt, { fee2: 0.08, rtOf: (m, x) => J.roundTrip(b.e.cfg, m, x) }, aut);
  assert.ok(gb !== 0, String(gb));
  const sim = simTrade(normCandles(raw(at2 - 10 * M)), 1004, at2, { stopPct: 0.7, targetPct: 1.2, rtPct: rt }).pct;
  assert.equal(E.driftLog()[0].now, +(sim - 0.05 - gb).toFixed(3));
  S.save('driftLog', []); S.save('autopsy', {}); S.save('journal', []);
});

test('🧪 정직한 시험은 예전 시험(앞·뒤 절반 모두 이득)에 더하는 조건: 뒤 절반에서 막는 게 손해면 t 가 커도 불통', () => {
  const rule = { id: 'x', c: 'thin', ko: 'x', skip: t => !!t.b };
  let i = 0;
  const tr = (pct, b) => { const at = iso(T0 + (i++) * 3600e3); return { at, opened: at, market: 'KRW-A' + i, mode: 'live', why: 'stop', entry: 1, pct, b }; };
  const jit = k => [0.05, -0.05, 0.1, -0.1][k % 4];
  const xs = [...many(20, k => (k % 5 === 0 ? tr(-1.0 + jit(k), true) : tr(0.3 + jit(k), false))), ...many(20, k => (k % 5 === 0 ? tr(0.2 + jit(k), true) : tr(0.6 + jit(k), false)))];
  const h = A.testRule(rule, xs, {}, { honest: true });
  assert.ok(h.t >= 2 && h.g2 < 0, JSON.stringify(h));
  assert.equal(h.pass, false); assert.match(h.why, /뒤 절반 -0.04%p/);
});

test('🧪 정직한 시험 t 는 같은 코인을 3시간 안에 거듭 산 거래를 한 묶음으로 셈 (같이 움직이는 거래로 t 가 부풀지 않게)', () => {
  const rule = { id: 'x', c: 'thin', ko: 'x', skip: t => !!t.b };
  const kp = [0.3, -0.2, 0.25, -0.15], chain = [-0.9, 0.1, -0.8, 0.15, -0.85, 0.05];
  const xs = many(40, i => ({ at: iso(T0 + i * 90 * M), market: 'KRW-K' + i, pct: kp[i % 4], why: 'stop' }));
  chain.forEach((m, c) => { for (let j = 0; j < 3; j++) xs.push({ at: iso(T0 + c * 600 * M + j * 40 * M + 7 * M), market: 'KRW-B' + c, pct: +(m + [0.02, -0.02, 0][j]).toFixed(2), b: 1, why: 'stop' }); });
  xs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const h = A.testRule(rule, xs, {}, { honest: true });
  assert.equal(h.blocked, 18); assert.ok(h.t < 2, String(h.t)); assert.equal(h.pass, false);
  assert.deepEqual(A.clusterMeans([[1, -0.9, 0, 'A'], [1, -0.7, 40 * M, 'A'], [1, 0.1, 300 * M, 'A'], [0, 0.2, 10 * M, 'A']]).map(([s, v]) => [s, +v.toFixed(2)]), [[1, -0.8], [0, 0.2], [1, 0.1]]);
});

// 다시 산 거래(판 지 20분, 20분 점검으로 판 코인)는 손실, 나머지는 소폭 이익 (re60.test.mjs 와 같은 꼴)
const rtr = (mk, openMin, holdMin, o = {}) => ({ market: mk, opened: iso(T0 + openMin * M), at: iso(T0 + (openMin + holdMin) * M), holdMin, mode: 'live', pct: 0.1, why: 'target', ...o });
const reCase = (k1, n1, rePct = k => -0.8 - (k % 3) * 0.05, nPct = i => 0.2 + (i % 3) * 0.05) => {
  const out = [];
  for (let k = 0; k < k1; k++) { out.push(rtr(`KRW-R${k}`, k * 360, 30, { why: 'scalptime', pct: -0.1 })); out.push(rtr(`KRW-R${k}`, k * 360 + 50, 30, { why: 'stop', pct: rePct(k) })); }
  for (let i = 0; i < n1; i++) out.push(rtr(`KRW-N${i}`, i * 180 + 100, 20, { pct: nPct(i) }));
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
};
test('🔁 새 규칙은 처음 통과해도 바로 안 켬 → 그 뒤 새 거래 15건(해당 2건)에서도 남긴 쪽이 나으면 켬 · 새 거래에서 지면 처음부터', () => {
  const ev = A.evalRules(A.reFill(reCase(10, 20)), {}, [], { re60: true });
  assert.deepEqual(ev.active, []); assert.ok(ev.tests.find(t => t.id === 're60').pass);
  assert.ok(ev.cand.re60 > 0);
  const short = A.evalRules(A.reFill(reCase(11, 22)), {}, [], { re60: true, cand: ev.cand });
  assert.deepEqual(short.active, [], '새 거래가 모자람'); assert.equal(short.cand.re60, ev.cand.re60);
  assert.deepEqual(A.evalRules(A.reFill(reCase(15, 30)), {}, [], { re60: true, cand: ev.cand }).active, ['re60']);
  // 새 거래에선 다시 산 게 이김 → 켜지 않고 후보도 지움
  const flip = A.reFill(reCase(15, 30, k => (k < 10 ? -0.8 - (k % 3) * 0.05 : 0.6)));
  const f = A.evalRules(flip, {}, [], { re60: true, cand: ev.cand });
  assert.ok(!f.active.includes('re60')); assert.equal(f.cand?.re60, undefined);
});

test('🔁 적용 중인 re60: t < 1 이고 막힌 거래가 남긴 거래만큼 괜찮으면 내림 (자리를 다툴 규칙이 없어 ⚠ 표시만으로는 영영 남던 것)', () => {
  const cyc = [0.4, -0.6, -0.5];
  const rows = A.reFill(reCase(10, 20, k => cyc[k % 3], i => cyc[i % 3]));
  const x = A.testRule(A.RULES.find(r => r.id === 're60'), rows, {}, { honest: true });
  assert.ok(x.t < 1 && x.km < 0 && x.bm >= x.km - A.HONEST.reDrop, JSON.stringify(x));
  assert.ok(!A.evalRules(rows, {}, ['re60'], { re60: true }).active.includes('re60'));
  // 막힌 쪽이 확실히 더 나쁘면(흩어짐이 커 t < 1 이어도) ⚠ 표시하고 유지 (손해 거래만 다시 들이지 않게)
  const worse = A.reFill(reCase(10, 20, k => [0.6, -1.4, -0.9][k % 3], i => cyc[i % 3]));
  const ew = A.evalRules(worse, {}, ['re60'], { re60: true }), xw = ew.tests.find(t => t.id === 're60');
  assert.ok(xw.t < 1 && xw.bm < xw.km - A.HONEST.reDrop, JSON.stringify(xw));
  assert.ok(ew.active.includes('re60')); assert.equal(xw.flag, true);
});

test('✋ 같은 코인을 60분 안 간격으로 거듭 관망한 줄은 한 묶음 (재회의·다시 훑기로 같은 결과를 여러 번 세서 억지 매수가 나던 것)', () => {
  const xcfg = { feePct: 0.04, slippagePct: 0.05 };
  const meet = (at, mk, xr) => [{ src: 'ZEN', at, market: mk, verdict: 'HOLD', ret: 0.3, codes: ['chasing_top'] }, { src: 'TEAM', at, market: mk, ret: 0.3, xr }];
  // 코인 4개 × 15분 간격 4번 = 16줄, 묶음 4개
  const list = many(16, i => meet(iso(T0 + (Math.floor(i / 4) * 300 + (i % 4) * 15) * M), `KRW-C${Math.floor(i / 4)}`, 0.3 + (i % 4) * 0.05)).flat();
  const w = J.zenWhy(xcfg, list, []), r = w.rows.find(x => x.k === 'chasing_top');
  assert.equal(r.xn, 4); assert.deepEqual(w.block, [], '묶음 4개 < 15');
  assert.equal(r.n, 16, '1시간 뒤 가격 표시는 줄 그대로');
  // 같은 값이라도 서로 다른 코인 16개면 막음 (기능은 그대로)
  const sep = many(16, i => meet(iso(T0 + i * 15 * M), `KRW-D${i}`, 0.3 + (i % 4) * 0.05)).flat();
  assert.deepEqual(J.zenWhy(xcfg, sep, []).block, ['chasing_top']);
  assert.deepEqual(J.episodes([{ at: iso(T0), market: 'A', x: 1 }, { at: iso(T0 + 50 * M), market: 'A', x: 3 }, { at: iso(T0 + 100 * M), market: 'A', x: 5 }, { at: iso(T0 + 200 * M), market: 'A', x: 7 }, { at: iso(T0 + 10 * M), market: 'B', x: 0 }]), [3, 0, 7], '바로 앞 줄과 60분 안이면 이어짐');
});
