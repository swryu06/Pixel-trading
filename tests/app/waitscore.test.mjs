// ⏳ 대기 작전 채점 + 깊이 자동 조정 (v163 · ⚙ waitTune)
//  세울 때 한 줄(waitLog) · 결과(가격 옴·안 옴·칼날·추격·막힘…) · 65분 뒤 짝 채점(바로·절반·끝까지·실제, 🪝 짝과 같은 재시뮬·비용) ·
//  ⏱ 작전은 이어만 둠(두 번 안 셈) · 깊이 관문(묶음·t·앞뒤 절반·새 묶음 확인·히스테리시스) · 무작위 세계 잘못 켜짐 ≤ 5% ·
//  ⚙ 끔 = 예전 그대로 · 카드는 자료 없어도 그려짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as W from '../../app/js/waitscore.js';
import * as E from '../../app/js/entry.js';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
import { waitOf, breakoutOf, waitBase } from '../../app/js/agents.js';
import { blitzPlan } from '../../app/js/codecrew.js';
import { simTrade } from '../../app/js/backtest.js';
import { BOUNCE } from '../../app/js/engine-rules.js';

const cfg = { ...DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05 };
const T0 = Date.parse('2026-12-01T00:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ascii = s => /^[\x20-\x7e]*$/.test(s);
const reset = () => { for (const k of ['waitLog', 'waitTune', 'driftLog', 'driftGate', 'driftOff', 'chaseLog', 'chaseOff', 'preds', 'journal', 'autGhost', 'autRules', 'outcomes', 'exitPick']) S.save(k, k === 'autRules' ? { active: [] } : k === 'waitTune' || k === 'driftGate' || k === 'driftOff' || k === 'chaseOff' ? {} : k === 'exitPick' ? null : []); };

// ── 엔진 (v162 시험과 같은 틀)
async function engine(px = 1000, o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, dipWait: true, waitEntry: true, waitTune: true, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.setPx = v => { px = v; };
  return { e, said };
}
const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 }, ...o });
const out = (o = {}) => ({ market: 'KRW-AAA', name: '에이', pick: pick(), regime: 'risk_on', analysts: {}, debate: [], zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, ...o });
const res = (o = {}) => ({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', pick: pick(), plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });

// ── 봉
const bar = (ms, o, h, l, c) => ({ t: kst(ms), open: o, high: h, low: l, close: c });
const flat = (from, n, px) => many(n, i => bar(from + i * 60e3, px, px, px, px));
const M = i => T0 + i * 60e3;
const dip = { id: 'd1', at: T0, m: 'KRW-AAA', kind: 'wait', px0: 1000, entry: 990, stopPct: 0.7, targetPct: 1.2, exp: T0 + 30 * 60e3, src: 'zen', rt: 0.23, atr: 0.4, bn: 1 };
// 절반(995)까지만 내려와 반등 → 절반은 삼 · 끝까지(990)는 안 옴 · 바로 산 쪽(1000)은 992 에서 손절
const B1 = [...flat(M(-10), 10, 1000), bar(M(0), 1000, 1000, 994.5, 995), bar(M(1), 995, 997, 995, 996.5), bar(M(2), 996.5, 996.5, 992, 993), bar(M(3), 993, 1010, 993, 1009), ...flat(M(4), 120, 1009)];

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⏳ 짝 채점: 바로 · 절반 · 끝까지 (🪃 반등 확인 규칙 · 못 사면 0 · 같은 재시뮬 · 실제 왕복 비용)', () => {
  const rt = 0.18, s = W.scoreWait(dip, B1, rt);
  assert.equal(s.now, -0.93, '바로: 손절 −0.7% − 실제 왕복 0.23%');
  assert.equal(s.half, 0.97, '절반 995: 바닥 994.5 에서 +0.15% (995.99) 반등에 삼 → 목표 +1.2% − 0.23%');
  assert.equal(s.full, 0, '끝까지 990: 안 옴 → 정확히 0');
  assert.equal(s.dh, 1.9); assert.equal(s.df, 0.93); assert.equal(s.real, 0, '안 샀으면 0');
  // 바로 쪽은 🪝 짝과 같은 재시뮬 (세운 봉은 그 값~종가로 자름)
  assert.equal(s.now, +(simTrade(E.nowBars(B1, 1000, T0), 1000, T0, { stopPct: 0.7, targetPct: 1.2, rtPct: rt }).pct - (0.23 - rt)).toFixed(3));
  // 보정(bias)은 재시뮬 쪽만 · 못 산 칸은 0 그대로
  const b = W.scoreWait(dip, B1, rt, 0.1);
  assert.equal(b.now, -1.03); assert.equal(b.half, 0.87); assert.equal(b.full, 0);
  // 🪃 끔(bn 없음): 닿으면 그 값(995)에 삼
  const t = W.dipFill({ ...dip, bn: undefined }, B1, 995);
  assert.equal(t.px, 995); assert.equal(t.b.t, kst(M(0)));
  assert.ok(Math.abs(W.dipFill(dip, B1, 995).px - 994.5 * 1.0015) < 1e-9, '🪃: 바닥 994.5 + 0.15%');
  // 실제로 산 것(bAt·bPx)은 같은 재시뮬
  const r = W.scoreWait({ ...dip, bAt: M(1) + 30e3, bPx: 996 }, B1, rt);
  assert.equal(r.real, 0.97);
  assert.equal(W.scoreWait(dip, flat(T0, 10, 1000), rt), null, '봉이 모자라면 채점 안 함');
  assert.equal(W.scoreWait({ ...dip, stopPct: null }, B1, rt), null, '계획 % 없으면 안 함');
});

test('⏳ 체결 규칙: 닿음은 0.03% 넘게 뚫어야 · 칼날 · 10분 반등 없음 · 반등이 0.3% 넘게 위면 추격 금지 · 작전 시간 밖은 안 셈', () => {
  // 990 을 989.8 까지(0.02%)만 → 안 닿음
  assert.equal(W.dipFill(dip, [...flat(M(-5), 5, 1000), bar(M(0), 1000, 1000, 989.8, 995), ...flat(M(1), 60, 1000)], 990), null);
  // 칼날: 닿은 봉 저점이 990 × (1 − 1.5 × 0.4%) = 984.06 아래
  assert.equal(W.dipFill(dip, [bar(M(0), 1000, 1000, 984, 990), ...flat(M(1), 60, 1000)], 990), null);
  // 닿고 나서 새 저점이 칼날 아래 → 못 삼 (같은 봉에 반등 고점이 있어도 저점 먼저로 봄)
  assert.equal(W.dipFill(dip, [bar(M(0), 1000, 1000, 989.5, 989.6), bar(M(1), 989.6, 995, 983, 984), ...flat(M(2), 60, 1000)], 990), null);
  // 10분 반등 없음
  assert.equal(W.dipFill(dip, [bar(M(0), 1000, 1000, 989.5, 989.6), ...flat(M(1), 12, 989.7), ...flat(M(13), 60, 1000)], 990), null);
  // 10분 안 반등 → 삼 (바닥 989.5 × 1.0015)
  const ok = W.dipFill(dip, [bar(M(0), 1000, 1000, 989.5, 989.6), ...flat(M(1), 5, 989.7), bar(M(6), 989.7, 991.5, 989.7, 991), ...flat(M(7), 60, 1000)], 990);
  assert.ok(Math.abs(ok.px - 989.5 * 1.0015) < 1e-9); assert.equal(ok.b.t, kst(M(6)));
  // 반등이 시가로 990 × 1.003 넘게 뛰어 버림 → 추격 금지
  assert.equal(W.dipFill(dip, [bar(M(0), 1000, 1000, 989.5, 989.6), bar(M(1), 994, 995, 994, 995), ...flat(M(2), 60, 1000)], 990), null);
  // 작전 끝(30분) 뒤에 닿은 것은 안 셈 · 세우기 전 봉도 안 셈
  assert.equal(W.dipFill(dip, [bar(M(-1), 1000, 1000, 980, 1000), ...flat(M(0), 30, 1000), bar(M(30), 1000, 1000, 989, 991), ...flat(M(31), 60, 1000)], 990), null);
  assert.equal(BOUNCE.maxMin, 10);
});

test('⏳ 돌파 작전: 바로 vs 그 값을 넘으면 · 0.5% 넘게 뛰어넘은 봉은 추격 금지라 0', () => {
  const bo = { ...dip, id: 'b1', kind: 'wbreak', entry: 1005, bn: undefined };
  const B = [...flat(M(-10), 10, 1000), ...flat(M(0), 3, 1000), bar(M(3), 1001, 1007, 1000, 1006), bar(M(4), 1006, 1020, 1006, 1019), ...flat(M(5), 120, 1019)];
  const s = W.scoreWait(bo, B, 0.18);
  assert.equal(s.full, 0.97, '1005 에 삼 → 목표 1017.06 닿음'); assert.equal(s.half, undefined);
  assert.equal(s.df, +(s.full - s.now).toFixed(3));
  const G = [...flat(M(-10), 10, 1000), ...flat(M(0), 3, 1000), bar(M(3), 1012, 1015, 1011, 1014), ...flat(M(4), 120, 1014)];
  assert.equal(W.scoreWait(bo, G, 0.18).full, 0, '시가 1012 > 1005 × 1.005');
  // (v163 고침) 넘은 봉 안에서 넘기 전 눌림(993)은 넘으면 칸의 손절이 아님 — 바로 칸(nowBars)처럼 체결가~종가로 자름
  const b2 = { ...bo, id: 'b2', px0: 995, entry: 1000, stopPct: 0.5, targetPct: 0.85, rt: 0.18 };
  const X = [...flat(M(-5), 5, 995), ...flat(M(0), 10, 995), bar(M(10), 994.5, 1003, 993, 1002), ...many(89, k => bar(M(11 + k), 1002 + k * 0.05, 1003 + k * 0.05, 1001.5 + k * 0.05, 1002.5 + k * 0.05))];
  const sx = W.scoreWait(b2, X, 0.18), rx = simTrade(X.map(b => (b === X[15] ? { ...b, open: 1000, low: 1000 } : b)), 1000, M(10), { stopPct: 0.5, targetPct: 0.85, rtPct: 0.18 });
  assert.equal(W.boFill(b2, X, 1000).px, 1000);
  assert.notEqual(rx.why, 'stop'); assert.equal(sx.full, +rx.pct.toFixed(3), '넘기 전 저점 993 으로 손절되지 않음');
  assert.ok(sx.full > 0, JSON.stringify(sx));
});

test('⏳ 기록: 세울 때 한 줄(작은 ASCII) · 끝나고 65분 뒤(반등 확인 10분 뒤) 채점 · 16시간 넘게 못 한 줄 버림 · 200줄', () => {
  reset();
  const row = (o = {}) => ({ ...dip, id: W.WS.keep + 'x', ...o });
  W.logWait(row({ id: 'a1' }), T0);
  assert.equal(W.waitEnd('a1', 'exp', T0 + 30 * 60e3), true);
  assert.equal(W.waitEnd('a1', 'fill', T0 + 31 * 60e3, 1000), false, '결과는 한 번만');
  assert.equal(W.waitDue(T0 + (40 + 64) * 60e3).length, 0); assert.equal(W.waitDue(T0 + (40 + 65) * 60e3).length, 1, '작전 끝 30분 + 반등 10분 + 65분');
  assert.equal(W.waitTo(W.waitLog()[0], T0 + 999 * 60e3), T0 + (30 + 10 + 62) * 60e3);
  // 산 줄: 산 시각 + 65분까지 기다림 · 가격 온 뒤 30분 넘게 지난 매수는 이 작전 것이 아님
  W.logWait(row({ id: 'a2', at: T0 + 1, exp: T0 + 10 * 60e3 }), T0);
  W.waitEnd('a2', 'fill', T0 + 5 * 60e3, 990, 'buy');
  assert.equal(W.waitBuy('KRW-AAA', T0 + 36 * 60e3, 991), false, '30분 넘음');
  assert.equal(W.waitBuy('KRW-AAA', T0 + 30 * 60e3, 991), true);
  const a2 = W.waitLog().find(e => e.id === 'a2');
  assert.equal(a2.out, 'buy'); assert.equal(a2.bAt, T0 + 30 * 60e3); assert.equal(a2.bPx, 991);
  assert.equal(W.dueAt(a2), T0 + (30 + 65) * 60e3);
  assert.equal(W.waitTo(a2, T0 + 999 * 60e3), T0 + (30 + 62) * 60e3);
  assert.equal(W.waitBuy('KRW-AAA', T0 + 31 * 60e3, 991), false, '한 번만');
  // 재확인 꼬리표: 가격 옴 → 🧭 쉼이면 결과도 쉼 · 이미 산 줄은 산 그대로 · 한 번만
  W.logWait(row({ id: 't1', at: T0 + 3 }), T0); W.waitEnd('t1', 'fill', T0 + 60e3, 990);
  assert.equal(W.waitTag('t1', 'entryoff'), true); assert.equal(W.waitLog().find(e => e.id === 't1').out, 'off');
  assert.equal(W.waitTag('t1', 'buy'), false);
  assert.equal(W.waitTag('a2', 'buy'), false, '꼬리표가 이미 있음');
  W.logWait(row({ id: 't2', at: T0 + 4 }), T0); W.waitEnd('t2', 'fill', T0 + 60e3, 990);
  assert.equal(W.waitBuy('KRW-AAA', T0 + 61e3, 990.5), true, '재확인 중에 삼');
  assert.equal(W.waitTag('t2', 'buy'), true); assert.deepEqual([W.waitLog().find(e => e.id === 't2').out, W.waitLog().find(e => e.id === 't2').r], ['buy', 'buy']);
  // 채점 안 하는 줄(ns: ⏱ 이음 · 스윙 · 계획 없음)은 채점 대상 아님 · 16시간 지나도 둠
  W.logWait(row({ id: 'a3', at: T0 + 2, ns: 1, ln: 'dw1', src: 'dw' }), T0); W.waitEnd('a3', 'exp', T0 + 30 * 60e3);
  assert.ok(!W.waitDue(T0 + 200 * 60e3).some(e => e.id === 'a3'));
  // 16시간 넘게 못 한 줄 버림 (다음 저장 때)
  W.logWait(row({ id: 'a4', at: T0 + 17 * 3600e3 }), T0 + 17 * 3600e3);
  assert.deepEqual(W.waitLog().map(e => e.id), ['a3', 'a4']);
  // 채점 저장 · 못 하면 버림
  W.saveWaitScore('a4', { now: 0.1, half: 0.2, full: 0, dh: 0.1, df: -0.1, real: 0 });
  assert.equal(W.waitLog().find(e => e.id === 'a4').half, 0.2);
  W.logWait(row({ id: 'a5', at: T0 + 17 * 3600e3 }), T0 + 17 * 3600e3); W.saveWaitScore('a5', null);
  assert.ok(!W.waitLog().some(e => e.id === 'a5'));
  for (let i = 0; i < 230; i++) W.logWait(row({ id: 'z' + i, at: T0 + 17 * 3600e3 + i }), T0 + 17 * 3600e3);
  assert.equal(W.waitLog().length, W.WS.keep); assert.ok(ascii(JSON.stringify(W.waitLog())));
  assert.equal(W.outOf('entryoff'), 'off'); assert.equal(W.outOf('block'), 'blk'); assert.equal(W.outOf('waitno'), 'fill');
});

// ── 묶음 · 관문
const zr = (at, m, d, o = {}) => ({ id: 'r' + at, at, m, kind: 'wait', src: 'zen', half: d, full: 0, now: 0, ...o });
test('⏳ 묶음: 같은 코인 60분 안(이어지면 계속) · 같은 회의(mt) → 하나 · 다른 코인·멀면 따로', () => {
  const H = 3600e3;
  assert.deepEqual(W.waitClusters([zr(0, 'A', 1), zr(50 * 60e3, 'A', 3), zr(100 * 60e3, 'A', 5)], e => e.half), [3], '50분 간격 이어짐 → 한 묶음');
  assert.deepEqual(W.waitClusters([zr(0, 'A', 1), zr(2 * H, 'A', 3)], e => e.half), [1, 3]);
  assert.deepEqual(W.waitClusters([zr(0, 'A', 1), zr(10, 'B', 3, { mt: 7 }), zr(20, 'C', 5, { mt: 7 })], e => e.half), [1, 4], '같은 회의 B·C 는 한 묶음');
  assert.deepEqual(W.waitClusters([zr(0, 'A', 1, { mt: 7 }), zr(30 * 60e3, 'B', 3), zr(40 * 60e3, 'A', 5)], e => e.half), [3, 3], 'A 판(0·40분) 은 이어짐 · B 는 따로 (시간 순: 첫 줄 기준)');
  const s = W.clStat([0.1, 0.3, 0.2, 0.2]);
  assert.equal(s.m, 4); assert.equal(s.mean, 0.2); assert.equal(s.h1, 0.2); assert.equal(s.h2, 0.2); assert.ok(s.t > 3);
  assert.equal(W.clStat(many(20, () => 0.05)).t, 99, '흩어짐 0 이면 ±99');
});

test('⏳ 깊이 관문: 묶음 15개 전엔 끝까지 · 통과해도 새 작전 10묶음으로 한 번 더 · 앞뒤 절반 · 히스테리시스 · ⚙ 끔 · 직접 주문', () => {
  reset();
  const H = 3600e3, good = (k, from = 0) => many(k, i => zr(from + i * 2 * H, 'C' + i, 0.2 + (i % 2 ? 0.05 : -0.05)));
  assert.equal(W.waitTune(cfg, good(14)).on, false, '14묶음: 얇음 → 오늘 그대로');
  assert.match(W.waitTune(cfg, good(14)).why, /15개부터 판단/);
  const L = good(15);
  const c1 = W.waitTune(cfg, L);
  assert.equal(c1.on, false); assert.equal(c1.cand, 1); assert.deepEqual(S.load('waitTune', {}), { c: L.at(-1).at });
  // (v163 고침) 확인은 후보가 된 뒤 36시간 지나 세운 작전만: 그 안의 작전은 아무리 좋아도 안 셈 (같은 장 흐름이 두 시험을 같이 통과시키지 않게)
  const Lin = [...L, ...good(12, 30 * H)];
  assert.equal(W.waitTune(cfg, Lin).on, false); assert.match(W.waitTune(cfg, Lin).why, /확인 중: 36시간 뒤 새 작전 0\/10묶음/);
  const L2 = [...L, ...good(9, 66 * H)];
  assert.equal(W.waitTune(cfg, L2).on, false); assert.match(W.waitTune(cfg, L2).why, /확인 중: 36시간 뒤 새 작전 9\/10묶음/);
  const L3 = [...L2, zr(100 * H, 'Z', 0.25)];
  const on = W.waitTune(cfg, L3);
  assert.equal(on.on, true, on.why); assert.equal(on.dep, 'half'); assert.equal(S.load('waitTune', {}).on, 1);
  assert.ok(ascii(JSON.stringify(S.load('waitTune', {}))));
  // 히스테리시스: 켜진 뒤엔 평균 > 0 · t ≥ 1 이면 유지 (새로 켜기엔 모자란 기록이라도)
  const weak = many(30, i => zr(i * 2 * H, 'C' + i, 0.02 + (i % 2 ? 0.08 : -0.08)));
  const kw = W.clStat(W.waitClusters(weak, e => e.half));
  assert.ok(kw.t >= 1 && kw.t < 2, JSON.stringify(kw));
  assert.equal(W.waitTune(cfg, weak).on, true, '켜짐 유지');
  S.save('waitTune', {});
  assert.equal(W.waitTune(cfg, weak).on, false, '새로 켜기엔 부족 (t < 2)');
  S.save('waitTune', { on: 1, at: 1 });
  assert.equal(W.waitTune(cfg, many(30, i => zr(i * 2 * H, 'C' + i, -0.01 + (i % 2 ? 0.05 : -0.05)))).on, false, '평균 −면 끝까지로');
  assert.deepEqual(S.load('waitTune', {}), {});
  // 앞 절반은 −, 뒤 절반만 크게 + → 전체 t 는 넘어도 안 켬
  const hl = many(30, i => zr(i * 2 * H, 'C' + i, i < 15 ? -0.05 + (i % 2 ? 0.01 : -0.01) : 0.6 + (i % 2 ? 0.05 : -0.05)));
  const hs = W.clStat(W.waitClusters(hl, e => e.half));
  assert.ok(hs.t >= 2 && hs.h1 < 0, JSON.stringify(hs)); assert.equal(W.waitTune(cfg, hl).on, false); assert.equal(W.waitTune(cfg, hl).cand, undefined);
  // 평균이 +0.03%p 미만이면 t 가 커도 안 켬
  assert.equal(W.waitTune(cfg, many(30, i => zr(i * 2 * H, 'C' + i, 0.02 + (i % 2 ? 0.001 : -0.001)))).cand, undefined);
  // 같은 코인 판을 여러 줄로 세지 않음: 한 코인 60분 안 30줄 = 1묶음
  assert.equal(W.waitTune(cfg, many(30, i => zr(i * 20 * 60e3, 'A', 0.3))).s.m, 1);
  // 눌림 회의 작전(src zen)만 (⏱·늦은 대기·돌파 줄은 안 셈)
  assert.equal(W.tuneRows([zr(1, 'A', 1, { src: 'late' }), zr(2, 'A', 1, { kind: 'wbreak' }), zr(3, 'A', 1, { src: 'dw' }), zr(4, 'A', 1)]).length, 1);
  // ⚙ 끔 · 직접 주문 = 끝까지 (상태도 지움)
  S.save('waitTune', { on: 1, at: 1 });
  assert.equal(W.waitTune({ ...cfg, waitTune: false }, L3).on, false); assert.deepEqual(S.load('waitTune', {}), {});
  assert.equal(W.waitTune({ ...cfg, mode: 'hand' }, L3).on, false);
  reset();
});

// 무작위 세계: 절반 − 끝까지 평균 0 · 코인 판·회의·장 흐름(30분 상관 0.6) 잡음 공유 · 40% 는 둘 다 안 와서 0 · 꼬리 두꺼움
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
function world(n, mu = 0, rho30 = 0.6) { // rho30: 장 흐름의 30분 상관 (0.6 ≈ 1시간 · 0.92 ≈ 6시간 · 0.98 ≈ 24시간 이어짐)
  const rows = []; let at = T0, reg = 0, last = null, lastC = 0;
  while (rows.length < n) {
    const gap = 15 * (0.5 + rnd() * 2); at += gap * 60e3;
    const r1 = Math.pow(rho30, gap / 30); reg = r1 * reg + Math.sqrt(1 - r1 ** 2) * gauss() * 0.2;
    const k = rnd() < 0.15 ? 2 : 1, mt = k > 1 ? at : 0;
    for (let j = 0; j < k; j++) {
      const same = last && at - last.at < 60 * 60e3 && rnd() < 0.5 && j === 0;
      const m = same ? last.m : 'C' + Math.floor(rnd() * 20), c = same ? lastC : gauss() * 0.35;
      rows.push(zr(at + j, m, rnd() < 0.4 ? 0 : mu + c + reg + gauss() * 0.3 * (rnd() < 0.1 ? 3 : 1), mt ? { mt } : {}));
      last = { at, m }; lastC = c;
    }
  }
  return rows;
}
// 채점 줄이 하나씩 쌓일 때마다 관문을 다시 봄 (최근 200줄) → 한 번이라도 켜지면 잘못 켜짐
const everOn = rows => { S.save('waitTune', {}); for (let i = 1; i <= rows.length; i++) if (W.waitTune(cfg, rows.slice(Math.max(0, i - W.WS.keep), i)).on) return true; return false; };
const naiveOn = rows => { for (let i = 1; i <= rows.length; i++) { const s = W.clStat(W.waitClusters(rows.slice(Math.max(0, i - W.WS.keep), i), e => e.half - e.full)); if (s.m >= 15 && s.mean >= 0.03 && s.t >= 2 && s.h1 > 0 && s.h2 > 0) return true; } return false; };
test('⏳ 무작위 세계(차이 0 · 잡음 공유)에서 채점마다 다시 봐도 잘못 켜짐 ≤ 5% · 새 묶음 확인 없이 보면 훨씬 자주 켜짐 · 진짜 차이는 잡음', () => {
  seed = 1234; // 400 세계 × 400줄: 잘못 켜짐 12/400 = 3% (확인 없이 141/400 = 35%) · 따로 800 세계 3.5% · 800줄 200 세계 4.5%
  const N = 400, ws = many(N, () => world(400));
  const bad = ws.filter(everOn).length, naive = ws.filter(naiveOn).length;
  assert.ok(bad / N <= 0.05, `잘못 켜짐 ${bad}/${N}`);
  assert.ok(naive / N > 0.15, `확인 없이 ${naive}/${N}`);
  seed = 7;
  const hit = many(60, () => world(600, 0.3)).filter(everOn).length;
  assert.ok(hit / 60 >= 0.6, `절반이 +0.3%p 나은 세계 600줄: ${hit}/60`); // 확인을 36시간 뒤로 미뤄 200줄 안에선 잘 못 켬 → 600줄에서 약 80%
  S.save('waitTune', {});
});
test('⏳ (v163 고침) 장 흐름이 6~24시간 이어지는 무작위 세계·더 긴 기록에서도 잘못 켜짐 ≤ 5% (확인을 36시간 뒤 작전으로만)', () => {
  // 고치기 전(확인 = 후보 바로 뒤 10묶음): 6시간 400줄 약 13% · 24시간 400줄 약 23% · 30분 1600줄 약 7%
  for (const [name, n, rho, N, sd] of [['6시간 400줄', 400, 0.92, 150, 21], ['24시간 400줄', 400, 0.98, 150, 22], ['6시간 800줄', 800, 0.92, 100, 23], ['30분 1600줄', 1600, 0.6, 60, 24]]) {
    seed = sd;
    const bad = many(N, () => world(n, 0, rho)).filter(everOn).length;
    assert.ok(bad / N <= 0.05, `${name}: 잘못 켜짐 ${bad}/${N}`);
  }
  S.save('waitTune', {});
});

// ── 엔진
const T = Date.now();
test('⏳ 엔진: 세울 때 한 줄 (회의 눌림·돌파·⏱ 이음·늦은 대기 · 같은 회의 묶음) · 결과 · ⚙ 끔 = 가격 그대로', async () => {
  reset();
  const a = await engine(1000);
  const w1 = waitOf(994, out(), 'BLITZ', T, true), w2 = breakoutOf(1006, out({ market: 'KRW-BBB', name: '비', pick: pick({ market: 'KRW-BBB' }) }), 'BLITZ', T);
  assert.ok(Array.isArray(w1.pp) && w1.pp.length === 3, 'waitBase pp: 그 값에 산다면 코드 계획 손절·목표 % + 호가 차이');
  const bp = blitzPlan(pick({ ticker: { price: 994 } }), true);
  assert.equal(w1.pp[0], +((1 - bp.stop_price / 994) * 100).toFixed(3)); assert.equal(w1.pp[2], 0.05);
  a.e.addWaits([w1, w2]);
  const L = W.waitLog();
  assert.equal(L.length, 2);
  const [r1, r2] = L;
  assert.equal(r1.kind, 'wait'); assert.equal(r1.src, 'zen'); assert.equal(r1.px0, 1000); assert.equal(r1.entry, 994); assert.equal(r1.at, T); assert.equal(r1.exp, w1.expiresAt);
  assert.equal(r1.stopPct, w1.pp[0]); assert.equal(r1.targetPct, w1.pp[1]); assert.equal(r1.bn, 1); assert.equal(r1.rt, J.roundTrip(a.e.cfg, 'KRW-AAA', 0.05));
  assert.equal(r2.kind, 'wbreak'); assert.equal(r2.entry, 1006); assert.equal(r2.bn, undefined);
  assert.ok(r1.mt && r1.mt === r2.mt, '같은 회의 묶음'); assert.equal(r1.ns, undefined);
  assert.equal(a.e.st.waits[0].wl, r1.id); assert.ok(ascii(JSON.stringify(L)));
  // 성안 작전 계획이 있으면 그 % (waitPlan 과 같은 검사)
  reset();
  const w3 = { ...waitOf(994, out(), 'BLITZ', T, true), plan: { stop_price: 988, target_price: 1006 } };
  a.e.st.waits = []; a.e.addWaits([w3]);
  assert.deepEqual([W.waitLog()[0].stopPct, W.waitLog()[0].targetPct], [+((1 - 988 / 994) * 100).toFixed(3), +((1006 / 994 - 1) * 100).toFixed(3)]);
  assert.equal(W.waitLog()[0].mt, undefined, '혼자 세운 작전은 묶음 표시 없음');
  // ⏱ 회의 중 오른 코인 대기: driftLog 가 짝을 잼 → 이음(ln)만 · 채점 안 함 (두 번 안 셈) · 🪝 합친 것은 src ch
  reset(); E.logDrift({ at: T, id: 'dwA', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.2, ch: 1 });
  a.e.st.waits = []; a.e.addWaits([{ ...waitBase(res(), 1000, 1004, 'GUARD', T, true), dropPct: 0.4, approved: true, dw: 'dwA' }]);
  assert.equal(W.waitLog()[0].src, 'ch'); assert.equal(W.waitLog()[0].ln, 'dwA'); assert.equal(W.waitLog()[0].ns, 1);
  // 늦은 대기 (회의 중 1% 넘게 오름 · 결재받은 회의 가격)
  reset(); a.e.st.waits = []; a.e.addWaits([{ ...waitBase(res(), 1000, 1015, 'GUARD', T, true), dropPct: 1.5, approved: true }]);
  assert.equal(W.waitLog()[0].src, 'late'); assert.equal(W.waitLog()[0].px0, 1015); assert.equal(W.waitLog()[0].entry, 1000);
});

test('⏳ 엔진 결과: 안 옴 · 칼날 · 반등 없음 · 추격 · 가격 옴(재확인 꼬리표) · 실제로 삼 · ⚙ 눌림 대기 꺼짐 · 막힘 · 새 작전이 덮음 · 3개 넘음', async () => {
  reset();
  const a = await engine(1000);
  a.e.recheck = async () => 'waitno';
  const mk = (m, px = 994, o = {}) => ({ ...waitOf(px, out({ market: m, pick: pick({ market: m }) }), 'BLITZ', T, true), ...o });
  // 안 옴
  a.e.addWaits([mk('KRW-A1')]);
  await a.e.checkWaits(a.e.st.waits[0].expiresAt + 1);
  assert.equal(W.waitLog()[0].out, 'exp');
  // 칼날: 994 × (1 − 0.6%) 아래로 한 번에
  a.e.addWaits([mk('KRW-A2')]); a.e.setPx(985);
  await a.e.checkWaits(T + 60e3);
  assert.equal(W.waitLog().at(-1).out, 'knife'); assert.equal(W.waitLog().at(-1).fp, 985);
  // 닿고 10분 반등 없음
  a.e.addWaits([mk('KRW-A3')]); a.e.setPx(993.5);
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, undefined, '닿음 표시만');
  await a.e.checkWaits(T + 12 * 60e3); assert.equal(W.waitLog().at(-1).out, 'tmo');
  // 반등이 0.3% 넘게 위 → 추격 금지
  a.e.addWaits([mk('KRW-A4')]); a.e.setPx(993.5); await a.e.checkWaits(T + 60e3);
  a.e.setPx(998); await a.e.checkWaits(T + 2 * 60e3);
  assert.equal(W.waitLog().at(-1).out, 'late');
  // 가격 옴 → 재확인 → 꼬리표 (반등 확인 뒤)
  a.e.addWaits([mk('KRW-A5')]); a.e.setPx(993.5); await a.e.checkWaits(T + 60e3);
  a.e.setPx(995.2); assert.equal(await a.e.checkWaits(T + 2 * 60e3), 'waitno');
  const r5 = W.waitLog().at(-1);
  assert.equal(r5.out, 'fill'); assert.equal(r5.r, 'waitno'); assert.equal(r5.fp, 995.2); assert.equal(r5.end, T + 2 * 60e3);
  // 🧭 유형 쉼 · 막힘 꼬리표는 결과로
  a.e.recheck = async () => 'entryoff';
  a.e.addWaits([mk('KRW-A6', 994, { kind: 'breakout' })]); a.e.setPx(994.5);
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, 'off');
  // 돌파 0.5% 넘게 뛰어넘음
  a.e.addWaits([mk('KRW-A7', 994, { kind: 'breakout' })]); a.e.setPx(1000);
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, 'late');
  // 재확인이 실패해도 남김
  a.e.recheck = async () => { throw new Error('x'); };
  a.e.addWaits([mk('KRW-A8', 994, { kind: 'breakout' })]); a.e.setPx(994.2);
  await a.e.checkWaits(T + 60e3).catch(() => {}); assert.equal(W.waitLog().at(-1).r, 'err');
  // ⚙ 눌림 대기 꺼짐 · 막힘
  a.e.st.waits = []; a.e.addWaits([mk('KRW-B1')]); a.e.cfg.dipWait = false; a.e.cfg.dipGo = false; /* 🟢 v228.x dipGo 기본 켬이면 그대로 실전 → 예전 그림자 전환 길 */ a.e.setPx(1000);
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, 'dsw', '🚀⑥ 그림자 모드여도 남아 있던 실전 눌림은 접음');
  a.e.addWaits([mk('KRW-B0')]); a.e.cfg.dipShadow = false;
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, 'dsw', '완전히 끔'); a.e.cfg.dipWait = true; a.e.cfg.dipShadow = true;
  // 🚀① 잠깐 막힘(나쁜 시간대 등)이면 대기 유지 · 멈춤·브레이커 정지·깨진 저장이면 접음 ('blk')
  a.e.addWaits([mk('KRW-B2')]); const blk = a.e.block; a.e.block = () => '시험 막힘';
  await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, undefined); assert.ok(a.e.st.waits.some(w => w.market === 'KRW-B2'));
  a.e.st.kill = true; await a.e.checkWaits(T + 60e3); assert.equal(W.waitLog().at(-1).out, 'blk'); a.e.st.kill = false; a.e.block = blk;
  // 같은 코인 새 작전이 덮음 · 3개 넘으면 오래된 것
  a.e.st.waits = []; a.e.addWaits([mk('KRW-C1')]); const c1 = W.waitLog().at(-1).id;
  a.e.addWaits([mk('KRW-C1', 995)]);
  assert.equal(W.waitLog().find(e => e.id === c1).out, 'repl');
  a.e.addWaits([mk('KRW-C2')]); a.e.addWaits([mk('KRW-C3')]); const first = a.e.st.waits[0].wl;
  a.e.addWaits([mk('KRW-C4')]);
  assert.equal(W.waitLog().find(e => e.id === first).out, 'trim');
  // 실제로 삼: 엔진처럼 재확인 안에서 바로 사면(⚡ scalpGo → propose → approve) 그 줄에 산 값·시각 · 꼬리표는 그 뒤에
  reset(); a.e.st.waits = []; a.e.st.positions = []; a.e.st.pending = null;
  a.e.recheck = async () => a.e.propose(res({ via: 'wait' }));
  a.e.addWaits([mk('KRW-AAA')]); a.e.setPx(993.5); await a.e.checkWaits(T + 60e3);
  a.e.setPx(995.2); assert.equal(await a.e.checkWaits(T + 2 * 60e3), 'buy');
  assert.equal(a.e.st.positions.length, 1);
  const rb = W.waitLog()[0];
  assert.equal(rb.out, 'buy'); assert.equal(rb.r, 'buy'); assert.equal(rb.fp, 995.2); assert.equal(rb.bPx, 995.2); assert.ok(rb.bAt > 0);
  // 결재를 기다렸다가 나중에(30분 안) 산 경우도: 가격 옴 줄에 붙음
  reset(); a.e.st.waits = []; a.e.st.positions = []; a.e.st.pending = null;
  a.e.recheck = async () => 'pending';
  a.e.addWaits([mk('KRW-AAA')]); a.e.setPx(993.5); await a.e.checkWaits(T + 60e3);
  a.e.setPx(995.2); await a.e.checkWaits(T + 2 * 60e3);
  assert.equal(W.waitLog()[0].out, 'fill'); assert.equal(W.waitLog()[0].r, 'pending');
  a.e.setPx(995.5); assert.equal(await a.e.propose(res({ via: 'wait' })), 'buy');
  assert.equal(W.waitLog()[0].out, 'buy'); assert.equal(W.waitLog()[0].bPx, 995.5);
});

test('⏳ 깊이 적용: 켜지면 회의 눌림 작전만 절반 (계획은 같은 % 로) · ⏱·늦은 대기·돌파는 그대로 · ⚙ 끔 = 예전 가격 그대로', async () => {
  reset();
  const H = 3600e3, rows = many(30, i => zr(T - 100 * H + i * 2 * H, 'C' + i, 0.3 + (i % 2 ? 0.05 : -0.05)));
  S.save('waitLog', rows); S.save('waitTune', { on: 1, at: 1 });
  const a = await engine(1000);
  const w = { ...waitOf(994, out(), 'BLITZ', T, true), plan: { stop_price: 988, target_price: 1006 } };
  a.e.addWaits([w]);
  const x = a.e.st.waits[0];
  assert.equal(x.entry, 997, '1000 − (1000 − 994) × 0.5'); assert.equal(x.e0, 994); assert.equal(x.dropPct, 0.3);
  assert.ok(Math.abs(x.plan.stop_price / 997 - 988 / 994) < 1e-7 && Math.abs(x.plan.target_price / 997 - 1006 / 994) < 1e-7, '계획 % 그대로');
  assert.match(a.said.join('\n'), /997원\(지금보다 -0\.3% · ⏳ 기록상 절반 깊이\)/);
  const r = W.waitLog().at(-1);
  assert.equal(r.entry, 997); assert.equal(r.e0, 994);
  // 채점은 끝까지 = 처음 값(e0), 절반 = 지금 값
  const s = W.scoreWait({ ...dip, entry: 995, e0: 990 }, B1, 0.18), s0 = W.scoreWait(dip, B1, 0.18);
  assert.deepEqual(s, s0, '옮긴 줄도 같은 두 칸으로 채점');
  // ⏱ · 늦은 대기 · 돌파 · 스윙은 안 옮김
  a.e.st.waits = [];
  a.e.addWaits([{ ...waitBase(res(), 1000, 1015, 'GUARD', T, true), dropPct: 1.5, approved: true }]);
  assert.equal(a.e.st.waits[0].entry, 1000);
  a.e.cfg.waitReal = 'off'; // 👔 v228.x 🎯 작전 현실화(돌파 당김)는 따로 시험 (meet3.test) · 여기선 ⏳ 깊이만
  a.e.addWaits([breakoutOf(1006, out({ market: 'KRW-BBB', pick: pick({ market: 'KRW-BBB' }) }), 'BLITZ', T)]);
  assert.equal(a.e.st.waits.find(q => q.market === 'KRW-BBB').entry, 1006);
  a.e.cfg.waitReal = 'live';
  a.e.addWaits([waitOf(990, out({ market: 'KRW-SW', pick: pick({ market: 'KRW-SW' }) }), 'BLITZ', T, false)]);
  assert.equal(a.e.st.waits.find(q => q.market === 'KRW-SW').entry, 990, '스윙 작전은 안 옮김');
  // ⚙ 끔 = 예전 가격 그대로 (기록은 계속)
  const b = await engine(1000, { waitTune: false });
  const n0 = W.waitLog().length;
  b.e.addWaits([{ ...waitOf(994, out(), 'BLITZ', T, true), plan: { stop_price: 988, target_price: 1006 } }]);
  assert.equal(b.e.st.waits[0].entry, 994); assert.equal(b.e.st.waits[0].e0, undefined); assert.deepEqual(b.e.st.waits[0].plan, { stop_price: 988, target_price: 1006 });
  assert.equal(W.waitLog().length, n0 + 1); assert.deepEqual(S.load('waitTune', {}), {});
  // 기록이 얇으면 오늘 그대로
  reset();
  const c = await engine(1000);
  c.e.addWaits([waitOf(994, out(), 'BLITZ', T, true)]);
  assert.equal(c.e.st.waits[0].entry, 994);
});

test('⏳ 그림자 채점: 끝나고 65분 뒤 1분봉 1번 (3개씩) · 하나가 실패해도 계속 · 같은 보정', async () => {
  reset();
  const a = await engine(1000);
  const raw = B1.map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
  W.logWait({ ...dip, id: 'k1', at: T0 }, T0); W.waitEnd('k1', 'exp', T0 + 30 * 60e3);
  W.logWait({ ...dip, id: 'k2', at: T0, m: 'KRW-BAD' }, T0); W.waitEnd('k2', 'exp', T0 + 30 * 60e3);
  const calls = [];
  a.e.api.candles = async (m, u, n, to) => { calls.push([m, u, n, to]); if (m === 'KRW-BAD') throw new Error('x'); return raw; };
  const now = T0 + (40 + 65) * 60e3;
  assert.equal(await a.e.waitScore(now, 0.18, 0, true), 1);
  assert.deepEqual(calls.map(c => c.slice(0, 3)), [['KRW-AAA', 1, 200], ['KRW-BAD', 1, 200]]);
  assert.equal(calls[0][3], kst(T0 + (30 + 10 + 62) * 60e3));
  const k1 = W.waitLog().find(e => e.id === 'k1');
  assert.deepEqual([k1.now, k1.half, k1.full, k1.dh, k1.df, k1.real], [-0.93, 0.97, 0, 1.9, 0.93, 0]);
  assert.equal(W.waitLog().find(e => e.id === 'k2').now, undefined, '실패한 줄은 다음에 (16시간 안)');
  // shadowScore 가 부름
  const src = readFileSync(new URL('../../app/js/engine-shadow.js', import.meta.url), 'utf8');
  assert.match(src, /await this\.waitScore\(now, rt, dB, dd\.length \|\| cd\.length\)/);
  assert.match(src, /const wd = waitDue\(now\)\.slice\(0, WS\.perRun\)/);
  reset();
});

test('⏳ ⚙ 스위치 · 카드 (자료 없어도 그려짐)', () => {
  assert.equal(S.DEFAULT_SETTINGS.waitTune, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /⏳ 대기 가격 자동 조정 \(기록으로 절반 깊이\)<select name="waitTune"><option value="true">켬[^<]*<\/option><option value="false">끔/);
  assert.match(html, /<h2>⏳ 대기 작전 채점<\/h2>.*<div id="waitscorecard"><\/div>/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.waitTune\.value = String\(c\.waitTune !== false\)/);
  assert.match(main, /c\.waitTune = f\.elements\.waitTune\.value !== 'false'/);
  assert.match(main, /\$\('#waitscorecard'\)\.innerHTML = waitHtml\(\)/);
  const i = main.indexOf('function waitHtml('), j = main.indexOf('\nfunction ', i + 10);
  const mk = new Function('waitStats', 'waitTune', 'WS', 'esc', 'signCls', 'engine', `${main.slice(i, j)}\n; return waitHtml;`);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), cls = n => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
  reset();
  const h0 = mk(W.waitStats, W.waitTune, W.WS, esc, cls, { cfg })();
  assert.match(h0, /아직 대기 작전 기록이 없습니다/); assert.match(h0, /지금 깊이: <b>끝까지 \(예전대로\)<\/b>/);
  assert.match(mk(W.waitStats, W.waitTune, W.WS, esc, cls, { cfg: { ...cfg, waitTune: false } })(), /⚙에서 꺼짐/);
  S.save('waitLog', [{ ...dip, out: 'exp', end: T0, now: -0.93, half: 0.97, full: 0, dh: 1.9, df: 0.93, real: 0 }, { ...dip, id: 'd2', out: 'buy', fp: 995, end: T0, bAt: T0, bPx: 995 }, { ...dip, id: 'd3', kind: 'wbreak', out: 'late', end: T0, now: 0.1, full: 0, df: -0.1, real: 0 }, { ...dip, id: 'd4', ln: 'x', ns: 1, src: 'dw' }]);
  const h1 = mk(W.waitStats, W.waitTune, W.WS, esc, cls, { cfg })();
  assert.match(h1, /<th>눌림 1건<\/th><th>바로<\/th><th>절반<\/th><th>끝까지<\/th><th>실제<\/th><\/tr><tr><td>평균<\/td><td class="dn">-0.93%<\/td><td class="up">\+0.97%<\/td><td class="">0%<\/td><td class="">0%<\/td>/);
  assert.match(h1, /<th>돌파 1건<\/th>/);
  assert.match(h1, /작전 3건: 가격 옴 1 \(산 것 1\) · 안 옴 1 · 칼날·반등 없음·추격 1/);
  assert.match(h1, /채점 대기 1/); assert.match(h1, /⏱ 작전 1건은 ⏱ 짝으로 채점/); assert.match(h1, /바로는 참고만/);
  reset();
});
