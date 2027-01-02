// ⏱ 회의 중 오른 코인 기다리기 (v161 · ⚙ driftWait): 📏 카드로 켜짐 · 짝 채점(바로 샀다면 vs 기다린 결과) · 손해면 3일 쉼 · 꺼지면 예전 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../app/js/entry.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
import { simTrade } from '../../app/js/backtest.js';
import { normCandles } from '../../app/js/ta.js';

const cfg = { ...DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05 };
const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = ms => new Date(ms).toISOString();
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { S.save('driftGate', {}); S.save('driftOff', {}); S.save('driftLog', []); S.save('journal', []); };
const pick = (sf = null) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, ...(sf ? { sf } : {}) });
const plan = { stop_price: 993, target_price: 1012 };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⏱ 오른 정도: 계획 손절 폭(0.5~1.2%로 자름)의 0.3배 넘게 올랐거나, 오른 만큼 더하면 추격 점검에 새로 걸릴 때만', () => {
  assert.equal(E.driftCheck(pick(), plan, 1002), null, '+0.2% = 손절 0.7%의 0.29배');
  assert.deepEqual(E.driftCheck(pick(), plan, 1003), { move: 0.3, sp: 0.7, R: 0.43, why: '손절 폭 0.7%의 0.43배' });
  assert.equal(E.driftCheck(pick(), plan, 998), null, '내린 건 기다리지 않음');
  assert.equal(E.driftCheck(pick(), { stop_price: 980 }, 1004).sp, 1.2, '손절 폭은 최대 1.2%로 자름');
  assert.equal(E.driftCheck(pick(), { stop_price: 999 }, 1002).sp, 0.5, '최소 0.5%');
  assert.equal(E.driftCheck(pick(), {}, 1010), null, '계획이 없으면 안 봄');
  // 30분 +0.9% → 오른 0.2%를 더하면 +1.1% (🚪 회의 문턱 1%)
  assert.match(E.driftCheck(pick({ ret30m: 0.9 }), plan, 1002).why, /오른 만큼 더하면 30분 사이 \+1.1% 이미 오름/);
  // 15분 +1.85% → +2.05% (꼭대기 추격 2%)
  assert.equal(E.driftCheck(pick({ ret15m: 1.85, posIn60mRangePct: 50 }), plan, 1002).why, '오른 만큼 더하면 꼭대기 추격');
  assert.equal(E.driftCheck(pick({ ret30m: 1.5 }), plan, 1002), null, '이미 걸려 있던 건 회의가 알고 산 것');
  assert.equal(J.MEAS.driftCut, 0.3);
});

const tr = (i, drift, pct, o = {}) => ({ at: iso(T0 + i * 60e3), mode: 'dry', market: 'KRW-AAA', pct, drift, stopPct0: 0.7, ...o });
test('⏱ 관문: 0일 — 📏 카드 "많이 올라서 삼" 줄이 "비슷" 줄보다 나쁠 때만 (각 10건) · ⚙ 끔·눌림 대기 끔·직접 주문이면 안 씀', () => {
  reset();
  const mid = many(10, i => tr(i, 0.05, 0.3)), up9 = many(9, i => tr(20 + i, 0.4, -0.3));
  assert.equal(E.driftGate(cfg, T0, [...mid, ...up9]).on, false);
  assert.deepEqual(S.load('driftGate', {}), {});
  const ts = [...mid, ...up9, tr(40, 0.35, -0.3)];
  assert.equal(E.driftGate(cfg, T0, [...mid, ...many(10, i => tr(20 + i, 0.4, 0.5))]).on, false, '많이 오른 쪽이 더 나으면 안 켬');
  assert.equal(E.driftGate(cfg, T0, [...mid, ...many(10, i => tr(20 + i, 0.4, -0.3, { px0: 990 }))]).on, false, '눌림 매수는 뺌 (📏 카드와 같음)');
  for (const c of [{ driftWait: false }, { waitEntry: false }, { mode: 'hand' }]) assert.equal(E.driftGate({ ...cfg, ...c }, T0, ts).on, false, JSON.stringify(c));
  assert.equal(E.driftGate({ ...cfg, mode: 'live' }, T0, ts).on, false, '모드마다 따로');
  const g = E.driftGate(cfg, T0, ts);
  assert.equal(g.on, true); assert.match(g.why, /많이 올라서 삼/);
  assert.equal(E.driftGate(cfg, T0, []).on, true, '한 번 켜지면 짝 채점으로만 꺼짐');
});

// 1분봉: at 부터 분마다 +0.3원 (1000 → 1012 는 40분)
const raw = (at, n = 140, p0 = 1000, d = 0.3) => many(n, i => ({ candle_date_time_kst: kst(at + i * 60e3), opening_price: p0 + i * d, high_price: p0 + (i + 1) * d, low_price: p0 + i * d - 0.2, trade_price: p0 + (i + 1) * d, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
test('⏱ 짝 채점: 바로 샀다면(오른 값) vs 기다린 결과(샀으면 그 값 · 못 샀으면 0) — 같은 재시뮬·실제 왕복 비용, 65분 뒤', () => {
  reset();
  const at = T0, rt = 0.18, e = { at, id: 'd1', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23 };
  const bars = normCandles(raw(at - 10 * 60e3));
  const now1 = simTrade(bars, 1004, at, { stopPct: 0.7, targetPct: 1.2, rtPct: rt }).pct - 0.05;
  const s = E.scoreDrift(e, bars, rt);
  assert.equal(s.mine, 0, '못 샀으면 0'); assert.equal(s.now, +now1.toFixed(3)); assert.equal(s.diff, +(-now1).toFixed(3));
  E.logDrift(e);
  assert.equal(E.driftFill('d1', at + 5 * 60e3, 1000), true);
  assert.equal(E.driftFill('d1', at + 6 * 60e3, 999), false, '한 번만');
  assert.equal(E.driftFill('zz', at, 1000), false);
  const f = E.driftLog()[0];
  assert.equal(f.buyAt, at + 5 * 60e3); assert.equal(f.buyPx, 1000);
  const s2 = E.scoreDrift(f, bars, rt), mine = simTrade(bars, 1000, at + 5 * 60e3, { stopPct: 0.7, targetPct: 1.2, rtPct: rt }).pct - 0.05;
  assert.equal(s2.mine, +mine.toFixed(3)); assert.equal(s2.diff, +(mine - now1).toFixed(3));
  // 65분: 기록 · 산 시각 둘 다 지나야
  assert.equal(E.driftDue(at + 66 * 60e3).length, 0, '산 지 61분');
  assert.equal(E.driftDue(at + 71 * 60e3).length, 1);
  E.saveDriftScore(at, 'KRW-AAA', s2);
  assert.equal(E.driftDue(at + 71 * 60e3).length, 0);
  assert.deepEqual(E.driftStats(), { n: 1, mine: +mine.toFixed(2), now: +now1.toFixed(2), diff: +(mine - now1).toFixed(2), buys: 1, wait: 0 });
  E.logDrift({ ...e, at: at + 1, id: 'd2' });
  E.saveDriftScore(at + 1, 'KRW-AAA', null);
  assert.equal(E.driftLog().length, 1, '봉이 모자라 못 채점한 건 버림');
  assert.ok(JSON.stringify(E.driftLog()[0]).length < 200, '저장은 작게');
});

test('⏱ 쉼: 짝 15건부터 최근 30건 평균(기다림 − 바로)이 마이너스면 3일 쉼 → 그 뒤 새 짝으로 다시', () => {
  reset();
  S.save('driftGate', { dry: { at: T0, why: 'x' } });
  const pair = (i, diff) => ({ at: T0 + i * 1000, id: 'p' + i, m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23, now: 0.2, mine: 0.2 + diff, diff });
  S.save('driftLog', many(14, i => pair(i, -0.1)));
  assert.equal(E.driftOff(T0 + 1e6), null, '14건');
  assert.equal(E.driftGate(cfg, T0 + 1e6).on, true);
  S.save('driftLog', many(15, i => pair(i, i < 10 ? 0.2 : -0.1)));
  assert.equal(E.driftOff(T0 + 1e6), null, '평균 플러스');
  S.save('driftLog', many(15, i => pair(i, -0.1)));
  const now = T0 + 2e6, off = E.driftOff(now);
  assert.equal(off.until, now + 3 * 86400e3); assert.match(off.why, /15번 기다린 결과가 바로 사기보다 평균 -0.10%p 손해/);
  const g = E.driftGate(cfg, now + 1);
  assert.equal(g.on, false); assert.equal(g.why, off.why);
  // 3일 뒤: 예전 짝은 안 셈
  assert.equal(E.driftGate(cfg, now + 3 * 86400e3 + 1).on, true);
  assert.equal(E.driftOff(now + 3 * 86400e3 + 2), null);
});

// ── 엔진
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  let n = 0;
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: typeof px === 'function' ? px(n++) : px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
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
const gateOn = () => S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });

test('⏱ 회의하는 사이 +0.4%(손절 0.7%의 0.57배): 켜졌으면 쫓아 사지 않고 회의 가격 대기 작전(결재받은 가격) + 짝 기록 · 꺼졌으면 예전처럼 삼', async () => {
  reset(); gateOn();
  const a = await engine(1004);
  assert.equal(await a.e.propose(res()), 'driftwait');
  assert.equal(a.e.st.positions.length, 0);
  const w = a.e.st.waits[0];
  assert.equal(w.entry, 1000); assert.equal(w.approved, true); assert.equal(w.scalp, true); assert.equal(w.dropPct, 0.4); assert.ok(w.dw);
  assert.ok(!a.e.cfg.dipWait, '눌림 대기가 꺼져 있어도(기본) 이 작전은 남음');
  const l = E.driftLog();
  assert.equal(l.length, 1); assert.equal(l[0].id, w.dw); assert.equal(l[0].px, 1004); assert.equal(l[0].px0, 1000);
  assert.equal(l[0].stopPct, 0.7); assert.equal(l[0].rt, J.roundTrip(a.e.cfg, 'KRW-AAA', 0.05));
  assert.match(a.said.find(t => t.startsWith('⏱')), /회의하는 사이 \+0.40% 올랐어요 \(손절 폭 0.7%의 0.57배\)/);
  a.e.checkWaits(Date.now()).catch(() => {}); // 남아 있던 대기를 접지 않음
  await new Promise(r => setTimeout(r, 5));
  assert.equal(a.e.st.waits.length, 1);
  // +0.2% (0.29배) 는 그대로 삼
  const b = await engine(1002);
  assert.equal(await b.e.propose(res()), 'buy');
  // 타이밍 맛보기 · 대기 작전으로 사기 · 가진 코인 더 사기는 예전 그대로
  const c = await engine(1004);
  assert.equal(await c.e.propose(res({ via: 'wait' })), 'buy');
  // ⚙ 끔이면 예전과 똑같이 삼
  const d = await engine(1004); d.e.cfg.driftWait = false;
  assert.equal(await d.e.propose(res()), 'buy');
  assert.equal(d.e.st.waits.length, 0);
  assert.equal(E.driftLog().length, 1);
});

test('⏱ 결재 직전(자동): 내린 쪽 취소는 켜져 있어도 예전 0.7% 그대로 (따로 재는 게 없음) · 오른 쪽 +0.8% 도 그대로 취소', async () => {
  reset(); gateOn();
  // 손절 1% 계획: 회의 가격 1000 → 결재 직전 992 (−0.8%) → 예전처럼 취소
  const a = await engine(n => (n === 0 ? 1000 : 992));
  await a.e.propose(res({ plan: { stop_price: 990, target_price: 1017 } }));
  assert.equal(a.e.st.positions.length, 0, '−0.8% 는 예전처럼 취소');
  assert.match(a.said.at(-1), /가격이 0.80% 움직여 계획이 맞지 않습니다/);
  // 손절 0.5% 계획: −0.6% 는 예전처럼 삼 (0.7% 안)
  const b = await engine(n => (n === 0 ? 1000 : 994));
  await b.e.propose(res({ plan: { stop_price: 995, target_price: 1010 } }));
  assert.equal(b.e.st.positions.length, 1, '−0.6% 는 예전처럼 삼');
  // 오른 쪽 +0.8% 는 그대로 취소
  const c = await engine(n => (n === 0 ? 1000 : 1008));
  await c.e.propose(res({ plan: { stop_price: 990, target_price: 1017 } }));
  assert.equal(c.e.st.positions.length, 0);
});

test('⏱ 기다린 작전이 사면 짝에 그 시각·값 · 포지션 측정에 회의→주문 초(eLag) · 65분 뒤 그림자 채점', async () => {
  reset(); gateOn();
  E.logDrift({ at: Date.now() - 5 * 60e3, id: 'dw1', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23 });
  const a = await engine(1000);
  assert.equal(await a.e.propose(res({ dw: 'dw1', via: 'wait' }, { seenAt: Date.now() - 30e3 })), 'buy');
  const pos = a.e.st.positions[0];
  assert.ok(pos.meas.eLag >= 30 && pos.meas.eLag <= 32, JSON.stringify(pos.meas));
  const l = E.driftLog()[0];
  assert.ok(Date.now() - l.buyAt < 5000); assert.equal(l.buyPx, 1000);
  // 그림자 채점 (5분마다): 기록 65분 뒤, 산 지 65분 뒤
  reset();
  const at = Date.now() - 80 * 60e3;
  E.logDrift({ at, id: 'dw2', m: 'KRW-AAA', px: 1004, px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23 });
  const b = await engine(1000);
  b.e.api.candles = async () => raw(at - 10 * 60e3);
  await b.e.shadowScore(Date.now());
  const s = E.driftLog()[0];
  assert.equal(s.mine, 0); assert.ok(s.now > 0 && s.diff === -s.now, JSON.stringify(s));
});
