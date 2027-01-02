// 📏 호가 차이 ÷ 손절 폭 막기 (v161 · ⚙ sprSkip): 📏 카드로 켜짐 · 유령(실제 왕복 비용)으로 기준 조정 · 꺼지면 예전 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../app/js/entry.js';
import * as A from '../../app/js/autopsy.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const cfg = { ...DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05 };
const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = ms => new Date(ms).toISOString();
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const tr = (i, spR, pct, o = {}) => ({ at: iso(T0 + i * 60e3), mode: 'dry', market: 'KRW-AAA', pct, spR, ...o });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { for (const k of ['sprGate', 'journal', 'autopsy', 'autRules']) S.save(k, k === 'journal' ? [] : {}); for (const k of ['sprGhost', 'autGhost']) S.save(k, []); };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('📏 관문: 0일 — 📏 카드 0.25 넘음 줄 10건 이상 · 0.1 미만 줄보다 나쁠 때만 켜짐 (⚙ 끔·직접 주문·부검 끔이면 안 씀)', () => {
  reset();
  const now = T0 + 100 * 60e3, lo = many(10, i => tr(i, 0.05, 0.3)), hi9 = many(9, i => tr(20 + i, 0.4, -0.4));
  assert.equal(E.sprGate(cfg, now, { ts: [...lo, ...hi9], gs: [] }).on, false, '9건이면 판단 보류');
  assert.deepEqual(S.load('sprGate', {}), {}, '자료가 모자라면 아무것도 저장 안 함');
  const hi = [...hi9, tr(40, 0.4, -0.4)], ts = [...lo, ...hi];
  assert.equal(E.sprGate(cfg, now, { ts: [...lo, ...many(10, i => tr(20 + i, 0.4, 0.5))], gs: [] }).on, false, '넓은 쪽이 더 나으면 안 켬');
  for (const c of [{ sprSkip: false }, { mode: 'hand' }, { autopsy: false }]) assert.equal(E.sprGate({ ...cfg, ...c }, now, { ts, gs: [] }).on, false, JSON.stringify(c));
  assert.equal(E.sprGate({ ...cfg, mode: 'live' }, now, { ts, gs: [] }).on, false, '모드마다 따로 (가상 기록으로 실전을 켜지 않음)');
  const g = E.sprGate(cfg, now, { ts, gs: [] });
  assert.equal(g.on, true); assert.equal(g.cut, E.SPR.cut); assert.equal(g.at, now);
  assert.equal(S.load('sprGate', {}).dry.cut, 0.25);
  assert.equal(E.sprGate(cfg, now + 1, { ts: [], gs: [] }).on, true, '한 번 켜지면 기록이 바뀌어도 유령·거래로만 조정');
  assert.ok(JSON.stringify(S.load('sprGate', {})).length < 200, '저장은 작게');
});

test('📏 자동 조정: 막힌 유령 20건부터 평균 ≥ 0 이거나 승률 ≥ 산 거래 승률이면 기준 +0.1 (0.5 = 끔) · 0.1~기준 거래가 확실히 나쁘면 −0.1 (최소 0.15)', () => {
  reset();
  const at0 = T0 + 50 * 60e3;
  S.save('sprGate', { dry: { cut: 0.25, at: at0, why: 'x' } });
  const kept = many(10, i => tr(60 + i, 0.05, i < 4 ? 0.5 : -0.3)); // 산 거래 승률 40%
  const gh = (n, pct, from) => many(n, i => ({ at: from + (i + 1) * 1000, market: 'KRW-B', type: 'spr', kind: 'entry', mode: 'dry', pct: typeof pct === 'function' ? pct(i) : pct }));
  let g = E.sprGate(cfg, at0 + 1, { ts: kept, gs: [...gh(30, 0.2, at0 - 60e3 * 60).map(x => ({ ...x, at: at0 - 1000 })), ...gh(19, 0.2, at0)] });
  assert.equal(g.cut, 0.25, '기준을 바꾼 뒤 유령 19건이면 그대로 (그 전 유령은 안 셈)');
  assert.equal(g.gN, 19);
  const t1 = at0 + 600e3;
  g = E.sprGate(cfg, t1, { ts: kept, gs: gh(20, 0.1, at0) });
  assert.equal(g.cut, 0.35, '막힌 유령이 평균 플러스 → 기준 올림'); assert.equal(S.load('sprGate', {}).dry.at, t1);
  assert.equal(E.sprGate(cfg, t1 + 1, { ts: kept, gs: gh(20, 0.1, at0) }).cut, 0.35, '같은 유령으로 두 번 안 올림');
  // 평균은 마이너스지만 승률(50%) ≥ 산 거래 승률(40%) → 올림
  g = E.sprGate(cfg, t1 + 2, { ts: kept, gs: gh(20, i => (i % 2 ? 0.1 : -0.3), t1) });
  assert.equal(g.cut, 0.45);
  // 평균 마이너스 · 승률 30% < 40% → 그대로 (막는 게 맞음)
  const t2 = S.load('sprGate', {}).dry.at;
  assert.equal(E.sprGate(cfg, t2 + 1, { ts: kept, gs: gh(20, i => (i % 10 < 3 ? 0.1 : -0.3), t2) }).cut, 0.45);
  g = E.sprGate(cfg, t2 + 2, { ts: kept, gs: gh(20, 0.05, t2) });
  assert.equal(g.cut, 0.5); assert.equal(g.on, false, '0.5 = 저절로 꺼짐');
  // 내림: 기준 0.25에서 산 거래 중 0.1~0.25 구간이 0.1 미만보다 확실히 나쁨 (t ≤ −1.5)
  reset();
  S.save('sprGate', { dry: { cut: 0.25, at: at0, why: 'x' } });
  const lo = many(10, i => tr(60 + i, 0.05, 0.3 + (i % 3) * 0.05)), mid = many(10, i => tr(80 + i, 0.2, -0.3 - (i % 3) * 0.05));
  assert.equal(E.sprGate(cfg, at0 + 1, { ts: [...lo, ...mid.slice(0, 9)], gs: [] }).cut, 0.25, '각 10건 넘어야');
  assert.equal(E.sprGate(cfg, at0 + 2, { ts: [...lo, ...many(10, i => tr(80 + i, 0.2, 0.3 + (i % 3) * 0.05 - 0.01))], gs: [] }).cut, 0.25, '비슷하면 그대로');
  g = E.sprGate(cfg, at0 + 3, { ts: [...lo, ...mid], gs: [] });
  assert.equal(g.cut, 0.15); assert.equal(g.on, true);
  assert.equal(E.sprGate(cfg, at0 + 4, { ts: [...lo, ...mid].map(t => ({ ...t, at: iso(at0 + 9e5) })), gs: [] }).cut, 0.15, '최소 0.15');
  assert.ok(E.welchT([1, 2, 3], [4, 5, 6]) < -1.5 && E.welchT([1], [2]) === 0);
});

test('📏 유령 채점: 그 코인 실제 왕복 비용(호가 차이 포함) · 거래 재시뮬 보정은 매도 쪽 절반만 다시 셈 → 두 번 안 뺌 (부검·보호 유령은 예전 그대로)', async () => {
  reset();
  const s = A.scoreGhost({ market: 'KRW-AAA', price: 1000, stopPct: 0.7, targetPct: 1.2, at: T0 }, [], 0.18, 0, 0.1);
  assert.ok(s.tries === 1, '봉이 없으면 다시');
  // 산 거래 5건(규칙대로 끝남): 재시뮬 − 실제 = 0.1 → 예전 보정 0.1 · 호가 차이 0.2인 거래로 다시 세면 0.1 + adj
  const now = T0 + 600 * 60e3, sp = 0.2;
  const ts = many(5, i => ({ at: iso(T0 + i * 3600e3), market: 'KRW-AAA', mode: 'dry', entry: 1000, pct: -0.5, why: 'stop', sp }));
  const aut = Object.fromEntries(ts.map(t => [A.autKey(t), { k: A.autKey(t), at: t.at, base: -0.4, v: A.AUT.v }]));
  assert.equal(A.simBias(ts, aut), 0.1);
  assert.equal(A.simBias(ts, aut, () => 0.05), 0.15, 'adj 를 더함');
  S.save('autopsy', aut);
  // 같은 유령을 부검 유령·📏 유령에 하나씩 (둘 다 호가 차이 0.2를 적어 둠)
  const g0 = { at: now - 70 * 60e3, market: 'KRW-AAA', price: 1000, stopPct: 0.7, targetPct: 1.2, mode: 'dry', kind: 'entry', sp };
  S.save('autGhost', [{ ...g0, type: 'probe' }]);
  S.save('sprGhost', [{ ...g0, type: 'spr', r: 0.29 }]);
  const bars = many(70, i => ({ candle_date_time_kst: kst(g0.at + i * 60e3), opening_price: 1000, high_price: 1000 + i * 0.3, low_price: 999.5 + i * 0.3, trade_price: 1000 + i * 0.3, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
  const api = { candles: async () => bars };
  const cost = { fee2: 2 * cfg.feePct, rtOf: (m, x) => J.roundTrip(cfg, m, x) };
  await A.autopsyRun(api, ts, 0.18, { now, wait: 0, mode: 'dry', cost });
  const a = S.load('autGhost', [])[0], b = S.load('sprGhost', [])[0];
  assert.ok(Number.isFinite(a.sim) && a.sim === b.sim, `${a.sim} ${b.sim}`);
  assert.equal(a.pct, +(a.sim - 0.1).toFixed(3), '부검 유령: 예전 그대로 (평평한 비용 − 보정)');
  // 📏 유령 = 예전 점수 − 매수 쪽 절반(미끄러짐 0.05 + 호가 차이 절반 0.1) — 비용 0.38 전부를 빼고, 보정도 같은 비용으로 다시 세서 매도 쪽은 한 번만
  assert.equal(J.roundTrip(cfg, 'KRW-AAA', sp), 0.38);
  assert.equal(+(b.pct - a.pct).toFixed(3), -0.15, `${b.pct} vs ${a.pct}`);
  // cost 없이(예전 방식으로) 부르면 📏 유령도 평평한 비용
  S.save('sprGhost', [{ ...g0, type: 'spr', r: 0.29 }]);
  await A.autopsyRun(api, ts, 0.18, { now, wait: 0, mode: 'dry' });
  assert.equal(S.load('sprGhost', [])[0].pct, a.pct);
  assert.equal(A.SPR_GHOST, 'sprGhost');
});

test('📏 유령 보관: 따로 최근 60건 (부검 유령을 밀어내지 않음)', () => {
  reset();
  for (let i = 0; i < 70; i++) A.addGhost({ market: `KRW-C${i}`, price: 1000, stopPct: 0.7, targetPct: 1.2, mode: 'dry', kind: 'entry', type: 'spr', sp: 0.3, r: 0.43 }, T0 + i * 1000, A.SPR_GHOST);
  const gs = S.load('sprGhost', []);
  assert.equal(gs.length, A.SPR_KEEP); assert.equal(gs.at(-1).market, 'KRW-C69');
  assert.equal(S.load('autGhost', []).length, 0);
  assert.ok(JSON.stringify(gs[0]).length < 220);
});

// ── 엔진 (매수 직전 · 회의 전 점검)
async function engine({ px = 1000, ob = [] } = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], calls = { ob: 0 };
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => { calls.ob++; return ob; }, warnings: async () => [],
  };
  return { e, said, calls };
}
const res = (sp = 0.3, o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: sp }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const gateOn = () => S.save('sprGate', { dry: { cut: 0.25, at: Date.now() - 1000, why: 'x' } });

test('📏 매수 직전: 관문이 켜졌으면 호가 차이 ÷ 손절이 기준 넘는 후보는 안 삼 (👻 📏 유령) · 주문 직전 호가 차이를 한 번 읽음', async () => {
  reset(); gateOn();
  const a = await engine();
  assert.equal(await a.e.propose(res(0.3)), 'spr');
  assert.equal(a.e.st.positions.length, 0); assert.equal(a.e.st.pending, null);
  assert.match(a.said.at(-1), /📏 에이: 호가 차이 0.3%가 손절 폭 0.7%의 43% \(기준 25%\)/);
  const gs = S.load('sprGhost', []);
  assert.equal(gs.length, 1); assert.equal(gs[0].type, 'spr'); assert.equal(gs[0].sp, 0.3); assert.equal(gs[0].stopPct, 0.7); assert.ok(!gs[0].pre);
  assert.equal(a.calls.ob, 1, '주문 직전 호가 한 번');
  const { CODE_VETO } = await import('../../app/js/engine.js');
  assert.ok(CODE_VETO.includes('spr'), '코드 점검 거부: 1등이 막히면 같은 회의 심사를 통과한 ⭐ 후보가 대신 (수수료 관문과 같음)');
  // 회의 땐 0.05였는데 주문 직전 호가가 0.3%로 벌어짐 → 그 값으로 막음
  const ob = [{ market: 'KRW-AAA', orderbook_units: [{ ask_price: 1003, bid_price: 1000, ask_size: 1, bid_size: 1 }] }];
  const b = await engine({ ob });
  assert.equal(await b.e.propose(res(0.05, { market: 'KRW-AAA' })), 'spr');
  // 기준 아래면 그대로 삼
  const c = await engine();
  assert.equal(await c.e.propose(res(0.1)), 'buy');
  assert.equal(c.e.st.positions.length, 1); assert.deepEqual(c.e.st.positions[0].sit, []);
});

test('📏 회의 전 점검(AI 0원)도 같은 기준으로 막음 · 가진 코인은 뺌', async () => {
  reset(); gateOn();
  const a = await engine();
  assert.deepEqual(a.e.preVeto(res(0.3).pick), { kind: 'spr', why: '호가 차이 0.3%가 손절 폭 0.7%의 43% (기준 25%)' });
  assert.equal(S.load('sprGhost', [])[0].pre, 1);
  assert.equal(a.e.preVeto(res(0.1).pick), null);
  a.e.st.positions = [{ id: 'h', market: 'KRW-AAA', qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1010, openedAt: Date.now(), mode: 'dry', scalp: true }];
  assert.equal(a.e.preVeto(res(0.3).pick), null);
});

test('📏 자료가 모자라거나 ⚙ 끔이면 예전처럼 삼 (상황 태그도 예전 그대로 · wide_spread 는 체결 때 잰 spR 로 ⚠ 카드에서만)', async () => {
  reset();
  const a = await engine();
  assert.equal(await a.e.propose(res(0.3)), 'buy', '📏 카드 자료 없음 → 예전 그대로');
  assert.equal(a.calls.ob, 0, '관문이 꺼졌으면 호가를 더 읽지 않음');
  assert.deepEqual(a.e.st.positions[0].sit, [], 'AI 교훈·회상에 들어가는 상황 태그는 그대로');
  assert.equal(J.SIT_KO.wide_spread, '호가 차이가 손절 폭에 비해 큼');
  gateOn();
  const b = await engine(); b.e.cfg.sprSkip = false;
  assert.equal(await b.e.propose(res(0.3)), 'buy');
  assert.deepEqual(b.e.st.positions[0].sit, [], '⚙ 끔 = 예전과 똑같음 (태그도 없음)');
  assert.equal(b.calls.ob, 0);
  assert.equal(b.e.preVeto(res(0.3).pick), null);
  assert.equal(S.load('sprGhost', []).length, 0);
});
