// ⏳ 확인 매수 · 🛟 본전 보호 자동 조정
import test from 'node:test';
import assert from 'node:assert/strict';
import { needConfirm, confirmStep, simExit, scoreConfirm, logConfirm, confirmLog, saveConfirmScore, confirmStats, confirmOff, beSimFor, beTune, saveBeSim, CONFIRM, BE } from '../../app/js/entry.js';
import { scalpExit } from '../../app/js/risk.js';
import { save, load, DEFAULT_SETTINGS } from '../../app/js/store.js';

// 한국 시간 1분봉 (t0 ms 부터)
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bars = (t0, rows) => rows.map(([o, h, l, c], i) => ({ t: kst(t0 + i * 60e3), open: o, high: h, low: l, close: c }));

test('확인이 필요한가: 꼭대기 위험이 있을 때만, 힘이 확실하면 바로', () => {
  assert.equal(needConfirm({}, { sit: ['breakout'] }), null);
  assert.deepEqual(needConfirm({}, { sit: ['surge', 'breakout'] }), { risky: ['surge'] });
  assert.match(needConfirm({}, { sit: ['overheat'], strong: true }).skip, /⭐/);
  assert.match(needConfirm({ tape: { buyPct: 70 } }, { sit: ['far_vwap'] }).skip, /체결 70%/);
  assert.match(needConfirm({ sf: { value5mVsAvg: 2.5 } }, { sit: ['far_vwap'] }).skip, /2\.5배/);
});

test('확인 판단: 밀리면 취소 · 더 가면 삼 · 양봉으로 버티면 삼 · 3분 지나면 가격으로', () => {
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  const c = { since: t0, px0: 1000, cancelPct: 0.5 };
  assert.equal(confirmStep(c, [], 994, t0 + 20e3).act, 'cancel');
  assert.equal(confirmStep(c, [], 1003.5, t0 + 20e3).act, 'buy');
  assert.equal(confirmStep(c, [], 1001, t0 + 20e3).act, '');
  // 끝난 1분봉이 음봉이면 계속 봄, 양봉이면 삼
  assert.equal(confirmStep(c, bars(t0, [[1000, 1001, 998, 999]]), 999, t0 + 70e3).act, '');
  assert.equal(confirmStep(c, bars(t0, [[1000, 1001, 998, 999], [999, 1002, 999, 1001.5]]), 1001, t0 + 130e3).act, 'buy');
  // 3분: 결정 가격 위면 삼, 아래면 취소
  assert.equal(confirmStep(c, bars(t0, [[1000, 1000, 998, 998], [998, 999, 997, 998], [998, 999, 997, 998]]), 999, t0 + 181e3).act, 'cancel');
  assert.equal(confirmStep(c, bars(t0, [[1000, 1000, 998, 998], [998, 999, 997, 998], [998, 999, 997, 998]]), 1000.5, t0 + 181e3).act, 'buy');
});

test('같은 규칙 계산: 손절 먼저 · 목표 · 본전 보호 시점', () => {
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  const b = bars(t0, [[1000, 1006, 999, 1005], [1005, 1006, 1000.5, 1001], [1001, 1002, 990, 991]]);
  // 손절 1% · 목표 2% · 비용 0.2%: 0.6R(+0.6%)에 본전 → 본전(+0.2%)에서 0원
  assert.equal(simExit(b, 1000, t0, 1, 2, 0.2, 0.6), 0);
  // 1R(+1%)은 안 닿음 → 손절 −1% − 0.2
  assert.equal(simExit(b, 1000, t0, 1, 2, 0.2, 1), -1.2);
  assert.equal(simExit(b, 1000, t0, 1, 0.5, 0.2, 1), 0.3); // 목표 먼저
  assert.equal(simExit([], 1000, t0, 1, 2, 0.2), null);
});

test('확인 매수 채점·통계·자동 쉼', () => {
  save('confirmLog', []); save('confirmOff', {});
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  const b = bars(t0, [[1000, 1000, 985, 990], [990, 1000, 989, 999], ...Array(60).fill([999, 999.5, 998.5, 999])]);
  // 바로 샀으면 손절(−1.2), 취소했으면 0 → +1.2 이득
  const r = scoreConfirm({ px0: 1000, at: t0, stopPct: 1, targetPct: 2, outcome: 'cancel' }, b, 0.2);
  assert.deepEqual(r, { now: -1.2, mine: 0, diff: 1.2 });
  logConfirm({ at: t0, m: 'KRW-A', outcome: 'cancel' });
  saveConfirmScore(t0, 'KRW-A', r);
  const st = confirmStats();
  assert.equal(st.n, 1); assert.equal(st.cancelSaved, 1); assert.equal(st.diff, 1.2);
  assert.equal(confirmOff(), null);
  // 15건 평균 손해면 3일 쉼
  save('confirmLog', Array.from({ length: CONFIRM.minN }, (_, i) => ({ at: i + 1, m: 'X', outcome: 'cancel', diff: -0.3, now: 0.3, mine: 0 })));
  const off = confirmOff(Date.now());
  assert.ok(off.until > Date.now()); assert.match(off.why, /손해/);
  // 쉬는 기간이 끝나면 다시 켜고 새로 채점
  assert.equal(confirmOff(off.until + 1), null);
  assert.ok(load('confirmOff', {}).reset);
});

test('본전 보호 자동 조정: 15건부터, 더 나은 시점이 0.03%p 넘게 좋을 때만', () => {
  save('beSim', {});
  assert.equal(beTune().r, 1);
  for (let i = 0; i < BE.minN; i++) saveBeSim('k' + String(i).padStart(2, '0'), { m: BE.m, 0.5: 0.1, 0.6: 0.2, 0.7: 0.15, 0.8: 0, 1: -0.1 });
  const t = beTune();
  assert.equal(t.r, 0.6); assert.equal(t.n, BE.minN); assert.match(t.why, /0\.6R/);
  save('beSim', {});
  for (let i = 0; i < BE.minN; i++) saveBeSim('k' + i, { m: BE.m, 0.5: 0.11, 0.6: 0.1, 0.7: 0.1, 0.8: 0.1, 1: 0.1 });
  assert.equal(beTune().r, 1);
  // 거래 하나를 1분봉으로 다시 돌리기
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  const fill = Array.from({ length: 67 }, () => [991, 992, 990.5, 991]); // 실제 매도 규칙(backtest.simTrade)은 60분치 봉이 있어야 계산
  const v = beSimFor({ opened: new Date(t0).toISOString(), entry: 1000, stopPct0: 1, targetPct0: 2 }, bars(t0, [[1000, 1006, 999, 1005], [1005, 1006, 1000.5, 1001], [1001, 1002, 990, 991], ...fill]), 0.2);
  assert.equal(v[0.5], 0); assert.equal(v[1], -1.2);
  assert.equal(beSimFor({ entry: 1000 }, [], 0.2), null);
});

test('스캘핑 보유: 본전 보호 시점 beR 반영 (없으면 1R)', () => {
  const cfg = { ...DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05 };
  const mk = beR => ({ entry: 1000, initStop: 990, stop: 990, target: 1020, openedAt: Date.now() - 60e3, ...(beR ? { beR } : {}) });
  const a = mk(); assert.equal(scalpExit(a, 1006, cfg), ''); assert.equal(a.stop, 990);
  const b = mk(0.6); assert.equal(scalpExit(b, 1006, cfg), 'trail'); assert.ok(b.stop > 1000);
});

test('엔진: 확인 중 밀리면 취소하고 기록, 버티면 사고 기록', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  save('confirmLog', []);
  const now = Date.now();
  let px = 990;
  e.api = { candles: async () => [], ticker: async () => [{ market: 'KRW-A', trade_price: px }] };
  e.st.pending = { id: 'x', market: 'KRW-A', name: 'A', price: 1000, krw: 10000, stopPct: 1, targetPct: 2, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }], confirm: { since: now - 30e3, px0: 1000, cancelPct: 0.5 } };
  assert.equal(await e.checkConfirm(now), 'cancel');
  assert.equal(e.st.pending, null);
  assert.match(said.at(-1)[1], /확인 매수 취소/);
  assert.equal(confirmLog().at(-1).outcome, 'cancel');
  // 버팀 → approve 호출
  px = 1004;
  let approved = 0; e.approve = async () => { approved++; };
  e.st.pending = { id: 'y', market: 'KRW-A', name: 'A', price: 1000, krw: 10000, stopPct: 1, targetPct: 2, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }], confirm: { since: now - 30e3, px0: 1000, cancelPct: 0.5 } };
  assert.equal(await e.checkConfirm(now), 'buy');
  assert.equal(approved, 1); assert.equal(e.st.pending.price, 1004); assert.equal(e.st.pending.confirm, undefined);
  assert.equal(confirmLog().at(-1).outcome, 'buy');
});

test('💰 진짜 손익: 매매 손익 − AI 비용 (오늘·7일·30일)', async () => {
  const J = await import('../../app/js/journal.js');
  save('journal', [
    { at: '2026-12-19T01:00:00Z', mode: 'live', pnl: 1000 },  // 한국 12-19
    { at: '2026-12-14T01:00:00Z', mode: 'live', pnl: -300 },  // 6일 전
    { at: '2026-12-01T01:00:00Z', mode: 'live', pnl: 500 },   // 18일 전
    { at: '2026-12-19T01:00:00Z', mode: 'dry', pnl: 9999 },
  ]);
  save('aicost', { '2026-12-19': { ACE: 800, TARO: 200 }, '2026-12-13': { ZEN: 1000 }, '2026-11-10': { ZEN: 5 } });
  const [d, w, m] = J.netPnl('live', '2026-12-19');
  assert.deepEqual(d, { label: '오늘', pnl: 1000, ai: 1000, net: 0 });
  assert.deepEqual([w.pnl, w.ai, w.net], [700, 2000, -1300]); // 12-13 은 7일 안
  assert.deepEqual([m.pnl, m.ai, m.net], [1200, 2000, -800]);
});

test('그림자 채점: 폰이 꺼져 있었어도 그 시각 1분봉(to)으로 채점', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  const now = Date.now(), at = now - 6 * 3600e3;
  save('confirmLog', [{ at, m: 'KRW-A', px0: 1000, stopPct: 1, targetPct: 2, outcome: 'cancel' }]);
  save('upGate', []); save('journal', []);
  const asked = [];
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  e.api = { candles: async (m, u, n, to) => { asked.push(to); return Array.from({ length: 70 }, (_, i) => ({ candle_date_time_kst: kst(at + i * 60e3), opening_price: 1000, high_price: 1000, low_price: i === 5 ? 985 : 999, trade_price: 999, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })); } };
  await e.shadowScore(now);
  assert.equal(asked[0], kst(at + 130 * 60e3));
  assert.equal(confirmLog()[0].diff, +(1 + (e.cfg.feePct + e.cfg.slippagePct) * 2).toFixed(3)); // 바로 샀으면 손절(−1% − 왕복 비용), 취소라 0
});

// v154: 🛟 본전 보호 재시뮬을 실제 매도 규칙(20분 점검 · 추적 손절)으로 · 예전 방식 기록은 안 섞음 · 60분치 봉이 생긴 뒤에
test('🛟 본전 보호 재시뮬: 실제 매도 규칙(20분 점검) · 예전 방식(m 없음) 기록은 안 셈 · 산 뒤 62분부터 채점', async () => {
  const t0 = Date.parse('2026-12-19T03:00:00Z');
  // 본전 위로 못 가고 −0.3%에서 맴돎: 예전 simExit 는 60분 종가, 실제 규칙은 20분 점검에서 정리
  const drift = bars(t0, Array.from({ length: 70 }, (_, i) => [i < 20 ? 999 : 997, 1000, i < 20 ? 998 : 996, i < 20 ? 999 : 997]));
  const v = beSimFor({ opened: new Date(t0).toISOString(), entry: 1000, stopPct0: 1, targetPct0: 2 }, drift, 0.2);
  assert.equal(v.m, BE.m); assert.equal(v[1], -0.3); // 20분째 종가 999 (−0.1%) − 비용 0.2
  assert.equal(simExit(drift, 1000, t0, 1, 2, 0.2), -0.5); // 예전 방식: 60분 종가 997
  assert.equal(beSimFor({ opened: new Date(t0).toISOString(), entry: 1000, stopPct0: 1, targetPct0: 2 }, drift.slice(0, 10), 0.2), null); // 봉이 모자라면 계산 안 함
  // 예전 방식 기록(m 없음)은 본전 시점 고르기에 안 씀
  save('beSim', {});
  for (let i = 0; i < BE.minN; i++) saveBeSim('o' + String(i).padStart(2, '0'), { 0.5: 0.3, 0.6: 0.2, 0.7: 0.1, 0.8: 0, 1: -0.1 });
  assert.deepEqual([beTune().r, beTune().n], [1, 0]);
  // 엔진: 산 지 62분 안 된 거래는 아직 안 채점 ('x'로 버리지 않음) · 예전 방식 기록은 16시간 안이면 다시
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  const now = Date.now(), tr = (opened, at, mk) => ({ opened: new Date(opened).toISOString(), at: new Date(at).toISOString(), market: mk, mode: 'dry', entry: 1000, stopPct0: 1, targetPct0: 2, pct: -0.3 });
  const early = tr(now - 10 * 60e3, now - 5 * 60e3, 'KRW-E'), done = tr(now - 70 * 60e3, now - 50 * 60e3, 'KRW-D'), oldM = tr(now - 3 * 3600e3, now - 170 * 60e3, 'KRW-O');
  save('journal', [oldM, done, early]); save('confirmLog', []); save('upGate', []); save('duel', []);
  save('beSim', { [oldM.at + oldM.market]: { 0.5: 0, 0.6: 0, 0.7: 0, 0.8: 0, 1: 0 } });
  const kst2 = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const asked = [];
  e.api = { candles: async (m, u, n, to) => { asked.push(m); const st = Date.parse(to + '+09:00') - 130 * 60e3; return Array.from({ length: 140 }, (_, i) => ({ candle_date_time_kst: kst2(st - 5 * 60e3 + i * 60e3), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })); } };
  await e.shadowScore(now);
  const m = load('beSim', {});
  assert.equal(m[early.at + early.market], undefined, '62분 전엔 안 함');
  assert.equal(m[done.at + done.market].m, BE.m); assert.equal(m[oldM.at + oldM.market].m, BE.m, '예전 방식 기록은 다시');
  assert.ok(!asked.includes('KRW-E'));
  save('beSim', {}); save('journal', []);
});
