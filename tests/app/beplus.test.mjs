// 🛟 정직한 본전선 BE+ (v161): 손절 매도가 손절선보다 밀려 팔리는 만큼(overStop) 본전선을 올림
//  · 재시뮬은 밀림(ov)을 넣어 '본전 정리 = 0.000' 착시를 없앰 · 그림자 짝(cur·plus) 15건, 앞 2/3·최근 1/3 모두 좋아야 켬
//  · 실전 본전 손절 15번 평균 0 이하면 3일 예전 선 · be:1 기록 · 🚪 '본전 손절' 줄 · ⚙ bePlus (끄면 예전 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simTrade } from '../../app/js/backtest.js';
import * as R from '../../app/js/risk.js';
import * as E from '../../app/js/entry.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bars = (t0, rows) => rows.map(([o, h, l, c], i) => ({ t: kst(t0 + i * 60e3), open: o, high: h, low: l, close: c }));
const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05 }; // 왕복 비용 0.18%
const RT = (cfg.feePct + cfg.slippagePct) * 2;
const T0 = Date.parse('2026-12-19T03:00:00Z');
const flat = n => Array.from({ length: n }, () => [1002, 1003, 1001.5, 1002]);
// 1R(+1%)에 닿아 본전선을 건 뒤 바로 밀려 내려옴 (두 번째 봉 저점 1001)
const BE_BARS = bars(T0, [[1000, 1011, 999, 1010], [1008, 1009, 1001, 1002], ...flat(60)]);
const P = { stopPct: 1, targetPct: 2, rtPct: RT, beR: 1 };
// 손절류 매도 기록 (overStop: 손절선보다 아래서 팔린 %)
const stopTr = (ov, o = {}) => ({ at: '2026-12-19T01:00:00Z', mode: 'live', why: 'stop', pct: -1, pnl: -100, overStop: ov, ...o });

test('🧪 simTrade: p.ov 는 손절류 체결을 낮추고, p.beLvl 은 본전선을 올림 (둘 다 없으면 예전과 똑같음)', () => {
  const base = simTrade(BE_BARS, 1000, T0, P);
  assert.deepEqual(simTrade(BE_BARS, 1000, T0, { ...P, ov: 0, beLvl: RT }), base, '기본값이면 예전 그대로');
  assert.equal(base.pct, 0); // 예전: 선에서 딱 팔린다고 침 → 본전 정리가 0.000
  const ov = simTrade(BE_BARS, 1000, T0, { ...P, ov: 0.1 });
  assert.equal(ov.why, 'stop'); assert.equal(ov.pct, -0.1, '설정보다 0.1% 더 밀리면 본전 정리가 실제로는 -0.1%');
  const plus = simTrade(BE_BARS, 1000, T0, { ...P, ov: 0.1, beLvl: 0.4 });
  assert.equal(plus.pct, 0.12, 'BE+ 선(+0.4%)이면 같은 밀림에도 +0.12%');
  // 시가가 선 아래에서 열리면 시가 (밀림을 두 번 빼지 않음)
  const gap = simTrade(bars(T0, [[1000, 1011, 999, 1010], [995, 996, 994, 995], ...flat(60)]), 1000, T0, { ...P, ov: 0.1 });
  assert.equal(gap.px, 995);
});

test('🧪 simTrade BE+: 선 × 1.0015 위에서만 검 (0.5R 이 선보다 아래면 기다림) · 20분 점검도 같은 조건', () => {
  // 손절 0.5% · 0.5R(+0.25%)에 닿았지만 BE+ 선(+0.4%) × 1.0015 = 1005.5 아래
  const bs = bars(T0, [[1000, 1003, 999, 1002.5], [1002, 1002.5, 1001, 1001.5], ...flat(60)]);
  const p = { stopPct: 0.5, targetPct: 2, rtPct: RT, beR: 0.5 };
  assert.equal(simTrade(bs, 1000, T0, p).why, 'stop', '예전 선은 걸리고 바로 정리');
  assert.notEqual(simTrade(bs, 1000, T0, { ...p, beLvl: 0.4 }).why, 'stop', 'BE+ 는 아직 안 걸어서 안 팔림');
  // 20분 점검: 종가 1004.5 (BE+ 선 1004 위지만 × 1.0015 아래) → 본전선 대신 추적선만
  const chk = bars(T0, [...Array.from({ length: 19 }, () => [1003, 1004, 1002.5, 1003]), [1004, 1004.6, 1003.8, 1004.5], [1004, 1004.2, 1003.2, 1003.4], ...flat(45)]);
  const q = { stopPct: 1, targetPct: 2, rtPct: RT, beR: 1 };
  assert.equal(simTrade(chk, 1000, T0, q).why, 'trailstop', '예전: 점검 때 본전선(1001.8) 걸고 1003.2에도 안 팔리다 1001.5에서 팔림');
  assert.equal(simTrade(chk, 1000, T0, { ...q, beLvl: 0.4 }).why, 'scalpmax', 'BE+: 점검 때 본전선 안 걸고 추적선(-0.5%)만');
});

test('🛟 scalpExit: pos.beLvl 이면 그 선 · 선 × 1.0015 위에서만 검 · 20분 점검도 · beLine', () => {
  const now = Date.now();
  const mk = o => ({ entry: 1000, initStop: 990, stop: 990, target: 1020, openedAt: now - 60e3, ...o });
  const a = mk(); assert.equal(R.scalpExit(a, 1010, cfg, now), 'trail'); assert.equal(+a.stop.toFixed(4), 1001.8, '없으면 예전 선');
  const b = mk({ beLvl: 0.4 }); assert.equal(R.scalpExit(b, 1010, cfg, now), 'trail'); assert.equal(+b.stop.toFixed(4), 1004);
  const c = mk({ beLvl: 0.4, beR: 0.5 }); assert.equal(R.scalpExit(c, 1005.2, cfg, now), '', '0.5R(1005)은 넘었지만 1004 × 1.0015 아래');
  assert.equal(c.stop, 990);
  assert.equal(R.scalpExit(c, 1005.6, cfg, now), 'trail'); assert.equal(+c.stop.toFixed(4), 1004);
  const d = mk({ beLvl: 0.4, openedAt: now - 21 * 60e3 }); assert.equal(R.scalpExit(d, 1004.5, cfg, now), 'trail');
  assert.equal(d.checked, true); assert.ok(d.stop < 1000, `점검: 선 × 1.0015 아래면 본전선 안 걺 (${d.stop})`);
  const e = mk({ beLvl: 0.4, openedAt: now - 21 * 60e3 }); R.scalpExit(e, 1006, cfg, now); assert.equal(+e.stop.toFixed(4), 1004);
  assert.deepEqual(R.beLine(mk({ beLvl: 0.1 }), cfg), { be: 1000 * (1 + RT / 100), plus: false }, '왕복 비용보다 낮으면 예전 선');
  assert.equal(R.BE_ARM, 1.0015);
});

test('📏 beLevel: 최근 30번 손절류 매도 밀림 중앙값 (10건 미만이면 예전 선) · 모드·이유 거름 · 0.6% 상한', () => {
  assert.equal(J.beLevel(cfg, Array.from({ length: 9 }, () => stopTr(0.2))), RT);
  assert.equal(J.stopOvX(cfg, Array.from({ length: 9 }, () => stopTr(0.2))), 0);
  const ten = Array.from({ length: 10 }, (_, i) => stopTr(i < 5 ? 0.1 : 0.3, i % 2 ? { why: 'trailstop' } : {}));
  assert.deepEqual(J.stopOver(cfg, ten), { n: 10, med: 0.2 });
  assert.equal(J.beLevel(cfg, ten), 0.31); // 0.08 + 0.2 + 0.03
  assert.equal(J.stopOvX(cfg, ten), 0.15); // 설정 미끄러짐 0.05 는 이미 비용에 있음
  const noise = [stopTr(5, { mode: 'dry' }), stopTr(5, { why: 'scalptime' }), stopTr(5, { overStop: undefined })];
  assert.equal(J.stopOver(cfg, [...noise, ...ten]).n, 10, '다른 모드 · 손절 아닌 매도 · 측정 없음은 뺌');
  assert.equal(J.stopOver(cfg, [stopTr(0.2, { why: 'meethalf', restWhy: 'stop' })]).n, 1, '절반 판 뒤 나머지 손절도 셈');
  assert.equal(J.beLevel(cfg, [...Array.from({ length: 10 }, () => stopTr(9)), ...Array.from({ length: 30 }, () => stopTr(0.2))]), 0.31, '최근 30건만');
  assert.equal(J.beLevel(cfg, Array.from({ length: 10 }, () => stopTr(1))), 0.6);
  assert.equal(J.beLevel(cfg, Array.from({ length: 10 }, () => stopTr(-0.2))), RT, '밀림이 적으면 예전 선 밑으로는 안 내려감');
});

test('🚪 매도 이유별 성적: 본전 손절(be:1)은 손절과 다른 줄', async () => {
  const list = [stopTr(0.2, { be: 1, pct: -0.05, pnl: -5 }), stopTr(0.2, { be: 1, pct: 0.02, pnl: 2 }), stopTr(0.3), { ...stopTr(0.1), why: 'target', pct: 1, pnl: 100 }];
  const ex = J.exitStats('live', list);
  assert.deepEqual(ex.map(x => [x.why, x.n]).sort(), [['bestop', 2], ['stop', 1], ['target', 1]]);
  assert.equal(ex.find(x => x.why === 'bestop').win, 50);
  const { EXIT_LABEL } = await import('../../app/js/engine-rules.js');
  assert.equal(EXIT_LABEL.bestop, '본전 손절');
});

test('🛟 beSimFor: BE+ 켬이면 0.5R~1R 칸에도 밀림을 넣고 지금 선(cur) vs BE+ 선(plus) 짝을 남김', () => {
  const t = { opened: new Date(T0).toISOString(), entry: 1000, stopPct0: 1, targetPct0: 2 };
  const off = E.beSimFor(t, BE_BARS, RT);
  assert.equal(off[1], 0); assert.equal(off.cur, undefined, '끄면 예전 그대로');
  const on = E.beSimFor(t, BE_BARS, RT, { ov: 0.1, bl: 0.4 });
  assert.equal(on[1], -0.1, '밀림이 들어가 본전 정리가 -0.1%');
  assert.deepEqual([on.cur, on.plus, on.bl, on.ov], [-0.1, 0.12, 0.4, 0.1]);
  const sl = E.beSimFor(t, BE_BARS, RT, { ov: 0.1, bl: 0.4, slip: 0.05 });
  assert.deepEqual([sl.cur, sl.plus, sl[1]], [-0.05, 0.17, -0.1], '짝은 사는 쪽 미끄러짐을 두 번 빼지 않음 (0.5R~1R 칸은 그대로)');
  const same = E.beSimFor(t, BE_BARS, RT, { ov: 0.1, bl: RT });
  assert.equal(same.cur, undefined, 'BE+ 선이 예전 선과 같으면 짝 안 남김 (비교할 게 없음)');
  const r6 = E.beSimFor({ ...t, beR: 0.6 }, BE_BARS, RT, { ov: 0.1, bl: 0.4 });
  assert.equal(r6.cur, r6[0.6], '짝은 그 거래의 본전 시점(beR)으로');
});

test('🛟 beTune 앞 2/3 · 최근 1/3 확인 (BE+ 켬): 최근 1/3에서 1R보다 못하면 1R', () => {
  const m = {};
  for (let i = 0; i < 15; i++) m['k' + String(i).padStart(2, '0')] = { m: E.BE.m, 0.5: 0, 0.6: i < 10 ? 0.3 : -0.2, 0.7: 0, 0.8: 0, 1: 0 };
  assert.equal(E.beTune(m).r, 0.6, '예전: 전체 평균만 봄');
  const h = E.beTune(m, { hold: true });
  assert.equal(h.r, 1); assert.match(h.why, /최근 1\/3/);
  for (let i = 10; i < 15; i++) m['k' + i][0.6] = 0.1;
  assert.equal(E.beTune(m, { hold: true }).r, 0.6, '둘 다 나으면 씀');
  S.save('beSim', {});
  assert.equal(E.beTuneFor({ bePlus: false }).n, 0);
});

// 그림자 짝 (키 = 판 시각 순)
const pairs = rows => Object.fromEntries(rows.map((r, i) => ['2026-12-19T0' + String(i).padStart(2, '0') + 'KRW-A', { m: E.BE.m, 1: r[0], cur: r[0], plus: r[1] }]));
const GOOD = Array.from({ length: 15 }, (_, i) => i % 5 === 0 ? [-0.1, 0.12] : [0.5, 0.5]); // 5번에 1번 본전 정리가 -0.1 → +0.12
const on = { ...cfg, bePlus: true };

test('🚦 BE+ 관문: 그림자 15건부터, 앞 2/3·최근 1/3 모두 평균(plus−cur) ≥ 0 이고 승률↑일 때만 켬', () => {
  S.save('bePlusOff', {});
  assert.match(E.bePlusGate(on, [], pairs(GOOD.slice(0, 14))).why, /그림자 14\/15/);
  const g = E.bePlusGate(on, [], pairs(GOOD));
  assert.equal(g.on, true, g.why); assert.equal(g.n, 15); assert.ok(g.all.winP > g.all.winC);
  assert.equal(E.bePlusGate({ ...on, bePlus: false }, [], pairs(GOOD)).on, false, '⚙ 끄면 닫힘');
  // 최근 1/3: 늦게 걸어 처음 손절까지 간 거래가 더 큼 → 수익이 줄어 닫힘 (승률이 올라도)
  const late = GOOD.map((r, i) => i === 11 ? [0.3, -1.2] : r);
  const b = E.bePlusGate(on, [], pairs(late));
  assert.equal(b.on, false); assert.match(b.why, /최근 1\/3.*수익/);
  // 앞 2/3: 승률이 안 오름 (짝이 다 같음) → 닫힘
  const flatOld = GOOD.map((r, i) => i < 10 ? [0.5, 0.5] : r);
  assert.match(E.bePlusGate(on, [], pairs(flatOld)).why, /앞 2\/3.*승률/);
  // 예전 방식(m 없음)·짝 없는 기록은 안 셈
  assert.equal(E.bePlusPairs({ a: { 1: 0, cur: 0, plus: 1 }, b: { m: E.BE.m, 1: 0 }, c: 'x' }).length, 0);
});

test('🚦 BE+ 실전 확인: BE+ 본전 손절 최근 15번 중간값이 0 이하면 3일 예전 선, 그 뒤 새로 셈', () => {
  S.save('bePlusOff', {});
  const now = Date.parse('2026-12-20T00:00:00Z');
  const be = (pct, at = '2026-12-19T10:00:00Z', o = {}) => ({ at, mode: 'live', why: 'stop', be: 1, bl: 0.31, pct, ...o });
  const fourteen = Array.from({ length: 14 }, () => be(-0.05));
  assert.equal(E.bePlusGate(on, fourteen, pairs(GOOD), now).on, true, '14번이면 아직 안 봄');
  const fine = [...Array.from({ length: 15 }, () => be(0.04)), be(-0.5, undefined, { bl: undefined }), be(-0.5, undefined, { mode: 'dry' })];
  assert.equal(E.bePlusGate(on, fine, pairs(GOOD), now).on, true, '평균 플러스 · BE+ 아닌 거래·다른 모드는 안 셈');
  const g = E.bePlusGate(on, [...fourteen, be(0.02)], pairs(GOOD), now);
  assert.equal(g.on, false); assert.match(g.why, /15번 중간값 -0\.05%\(절반 넘게 손실\)라 3일/);
  assert.equal(S.load('bePlusOff', {}).until, now + 3 * 86400e3);
  assert.equal(E.bePlusGate(on, [], pairs(GOOD), now + 86400e3).on, false, '3일 동안은 닫힘');
  const after = now + 3 * 86400e3 + 1;
  assert.equal(E.bePlusGate(on, [...fourteen, be(0.02)], pairs(GOOD), after).on, true, '쉬고 나면 그 전 거래는 안 셈');
  assert.equal(S.load('bePlusOff', {}).reset, now + 3 * 86400e3);
  S.save('bePlusOff', {});
});

test('🛟 bePlusPos: 관문이 열리고 BE+ 선이 왕복 비용보다 높을 때만 새 포지션에 beLvl', () => {
  S.save('bePlusOff', {}); S.save('beSim', pairs(GOOD));
  const ten = Array.from({ length: 10 }, () => stopTr(0.2));
  assert.deepEqual(E.bePlusPos(on, ten), { beLvl: 0.31 });
  assert.deepEqual(E.bePlusPos(on, ten.slice(0, 9)), {}, '밀림 측정 10건 미만 → 예전 선');
  assert.deepEqual(E.bePlusPos(on, Array.from({ length: 10 }, () => stopTr(0.05))), {}, '밀림이 작으면 BE+ = 예전 선');
  assert.deepEqual(E.bePlusPos({ ...on, bePlus: false }, ten), {});
  S.save('beSim', pairs(GOOD.slice(0, 10)));
  assert.deepEqual(E.bePlusPos(on, ten), {}, '그림자 짝 15건 전');
});

// ── 엔진
async function engine(mode = 'live') {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode, style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, bePlus: true });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ qty: krw / px, avg: px, cost: krw, fee: 0 }), sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said };
}
const posOf = o => ({ id: 'p' + Math.random(), market: 'KRW-XRP', name: 'x', qty: 10, entry: 1000, cost: 10000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true, ...o });

test('🏷 거래 기록: 본전으로 올린 손절선(점검 전)에서 판 손절만 be:1 · BE+ 선 bl · 1R 아닌 beR', async () => {
  S.save('journal', []);
  const { e } = await engine();
  const lvl = 1000 * (1 + RT / 100);
  e.st.positions = [posOf({ stop: lvl, beDone: true, beR: 0.6 })];
  await e.close(e.st.positions[0], 'stop', 1000);
  const t1 = J.trades().at(-1);
  assert.equal(t1.be, 1); assert.equal(t1.beR, 0.6); assert.equal(t1.bl, undefined);
  e.st.positions = [posOf({ stop: 1004, beDone: true, beLvl: 0.4 })];
  await e.close(e.st.positions[0], 'stop', 1003);
  assert.deepEqual([J.trades().at(-1).be, J.trades().at(-1).bl, J.trades().at(-1).beR], [1, 0.4, undefined]);
  e.st.positions = [posOf({ stop: 1002.5, beDone: true, btcTight: true })]; // 📉 BTC 급락으로 본전선보다 더 당김
  await e.close(e.st.positions[0], 'stop', 1002);
  assert.equal(J.trades().at(-1).be, undefined, '본전선이 아닌 곳에서 판 건 본전 손절 아님');
  e.st.positions = [posOf({ stop: 985 })];
  await e.close(e.st.positions[0], 'stop', 984);
  assert.equal(J.trades().at(-1).be, undefined);
  assert.deepEqual(J.exitStats('live').map(x => x.why).sort(), ['bestop', 'stop']);
});

test('🏷 화면 꺼진 동안 목표가를 찍었으면 BE+ 선으로 올리고 본전 표시 · 절반 판 나머지도 같은 선', async () => {
  const { e } = await engine();
  const from = Date.now() - 10 * 60e3;
  e.api.candles = async () => [{ candle_date_time_kst: kst(from + 60e3), low_price: 1001, high_price: 1025 }];
  const p = posOf({ beLvl: 0.4 }); e.st.positions = [p];
  await e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1015' }]);
  assert.equal(+p.stop.toFixed(4), 1004); assert.equal(p.beDone, true);
  // 매도 회의 절반: 나머지 손절선은 BE+ 선, 선 × 1.0015 위일 때만
  const h = posOf({ beLvl: 0.4, qty: 100, cost: 100000 }); e.st.positions = [h];
  await e.close(h, 'meethalf', 1005, 0.5);
  assert.equal(h.stop, 990, '1005 는 1004 × 1.0015 아래');
  const h2 = posOf({ beLvl: 0.4, qty: 100, cost: 100000 }); e.st.positions = [h2];
  await e.close(h2, 'meethalf', 1010, 0.5);
  assert.equal(+h2.stop.toFixed(4), 1004);
});

test('🛟 새 포지션: 관문이 열렸을 때만 beLvl (⚙ 끄면 예전 선) · 그림자 채점이 짝을 남기고 바뀌면 알림', async () => {
  S.save('bePlusOff', {}); S.save('beSim', pairs(GOOD));
  S.save('journal', Array.from({ length: 10 }, () => stopTr(0.2)));
  const pend = () => ({ id: 'n' + Math.random(), market: 'KRW-XRP', name: 'x', price: 1000, krw: 50000, stopPct: 1, targetPct: 2, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }] });
  const { e, said } = await engine();
  e.st.pending = pend(); await e.approve('승인');
  assert.equal(e.st.positions.length, 1); assert.equal(e.st.positions[0].beLvl, 0.31);
  const { e: e2 } = await engine(); e2.cfg.bePlus = false;
  e2.st.pending = pend(); await e2.approve('승인');
  assert.equal(e2.st.positions.length, 1); assert.equal(e2.st.positions[0].beLvl, undefined);
  // 그림자 채점: 산 지 62분 넘은 거래를 1분봉으로 → cur·plus 짝 (밀림 0.15 = 중앙값 0.2 − 설정 0.05)
  const now = Date.now(), op = now - 70 * 60e3;
  S.save('journal', [...Array.from({ length: 10 }, () => stopTr(0.2)), { at: new Date(op + 3 * 60e3).toISOString(), opened: new Date(op).toISOString(), market: 'KRW-B', mode: 'live', why: 'stop', entry: 1000, stopPct0: 1, targetPct0: 2, pct: -0.1 }]);
  S.save('beSim', pairs(GOOD.slice(0, 14)));
  e.api.candles = async () => [[1000, 1011, 999, 1010], [1008, 1009, 1001, 1002], ...flat(80)].map(([o, h, l, c], i) => ({ candle_date_time_kst: kst(op + i * 60e3), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 }));
  e.bpOn = false;
  await e.shadowScore(now);
  const v = E.beSims()[new Date(op + 3 * 60e3).toISOString() + 'KRW-B'];
  assert.deepEqual([v.cur, v.plus, v.bl, v.ov], [-0.1, 0.03, 0.31, 0.15], '실제 손익 기준: 예전 선 −0.1% → BE+ 선 +0.03%');
  assert.equal(v[1], -0.15, '0.5R~1R 칸에도 밀림 (예전 재시뮬 방식 그대로: 비용을 넉넉히)');
  assert.ok(said.some(s => /정직한 본전선\(BE\+\) 켬/.test(s)), said.join('\n'));
});

test('⚙ 스위치: 기본 켬 · 설정 화면 · 불러오기/저장', () => {
  assert.equal(S.DEFAULT_SETTINGS.bePlus, false, '✋ v228.x 기본 끔 (증명 실패)');
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<select name="bePlus"><option value="true">켬[^<]*<\/option><option value="false">끔/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.bePlus\.value = String\(c\.bePlus !== false\)/);
  assert.match(main, /c\.bePlus = f\.elements\.bePlus\.value !== 'false'/);
  assert.match(main, /bePlusHtml\(\)/);
});
