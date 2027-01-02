// 🪝 추격 매수 → 눌림 대기 (v162 · ⚙ chaseWait): 급등·VWAP 위·과열이면 바로 안 사고 손절 폭의 f배 아래에서 5분
//  깊이 자르기 · 대기 하나(🔬 부검 눌림 · ⏱ 회의 중 오른 코인 대기와 겹쳐도) · 부검 시험용 유령 안 섞음 · 짝 채점(같은 재시뮬) ·
//  깊이 고르기·쉼·전제·히스테리시스 · ⚙ 끔 = 예전 그대로 · 카드는 자료 없어도 그려짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../../app/js/entry.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
import { AUT, ghosts, testRule, RULES, withGhosts } from '../../app/js/autopsy.js';
import { simTrade } from '../../app/js/backtest.js';

const cfg = { ...DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05 };
const T0 = Date.parse('2026-12-01T00:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { for (const k of ['chaseLog', 'chaseOff', 'preds', 'journal', 'autGhost', 'autRules', 'driftGate', 'driftOff', 'driftLog', 'confirmLog', 'confirmOff', 'outcomes']) S.save(k, k === 'autRules' ? { active: [] } : k.endsWith('Off') || k === 'driftGate' ? {} : []); };
// 후보 기록 (점수판 TEAM · 규칙대로 팔았으면 xr): 추격(15분 +1.2%) n1건 xr a1 · 나머지 n0건 xr a0 (시간 순으로 번갈아 · 앞뒤 절반 모두 두 묶음이 있게)
const teamRows = (n1, a1, n0, a0, rk1 = { r15: 1.2, pos: 50, rsi: 55 }) => many(Math.max(n1, n0), i => [...(i < n1 ? [{ src: 'TEAM', at: 2 * i, rk: rk1, xr: a1 }] : []), ...(i < n0 ? [{ src: 'TEAM', at: 2 * i + 1, rk: { r15: 0.1, pos: 40, rsi: 50 }, xr: a0 }] : [])]).flat();
const premOn = () => S.save('preds', teamRows(30, -0.5, 30, 0.1));
// 채점된 짝 (df: 깊이 0.25·0.5·0.75배)
const pair = (i, df, o = {}) => ({ at: T0 + i * 1000, m: 'KRW-AAA', px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: 0.23, f: 0.5, d: 0.35, tags: 's', outcome: 'shadow', now: 0.1, df, fl: 7, ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🪝 깊이: 손절 폭 × f 를 0.15~0.8% 로 자름 (소수 2자리) · 대기는 부검 눌림과 같은 5분 · 태그 3개만', () => {
  assert.equal(E.chaseDepth(0.5, 0.7), 0.35);
  assert.equal(E.chaseDepth(0.25, 0.4), 0.15, '0.1 → 최소 0.15');
  assert.equal(E.chaseDepth(0.75, 1.2), 0.8, '0.9 → 최대 0.8');
  assert.equal(E.chaseDepth(0.75, 0.6), 0.45);
  assert.deepEqual(E.CHASE.fs, [0.25, 0.5, 0.75]); assert.equal(E.CHASE.f0, 0.5);
  assert.ok(E.CHASE.waitMin <= AUT.dipMin, '회의를 막는 시간이 부검 눌림(5분)보다 길지 않음');
  assert.deepEqual(E.chaseTags(['breakout', 'surge', 'overheat', 'trend_down_1h', 'far_vwap']), ['surge', 'overheat', 'far_vwap']);
  assert.equal(E.chaseCode(['far_vwap', 'surge', 'breakout']), 'vs');
  assert.deepEqual(E.chaseRk({ vsVwap60mPct: 0.8361, ret30m: 1.004 }), { vw: 0.84, r30: 1 });
  assert.deepEqual(E.chaseRk({}), {});
  assert.equal(E.chaseSure(null, true), 'star'); assert.equal(E.chaseSure({ tape: { buyPct: 70 } }), 'tape'); assert.equal(E.chaseSure({ sf: { value5mVsAvg: 2.5 } }), 'val'); assert.equal(E.chaseSure({}), '');
});

// ── 짝 채점
const bar = (ms, o, h, l, c) => ({ t: kst(ms), open: o, high: h, low: l, close: c });
const flat = (from, n, px) => many(n, i => bar(from + i * 60e3, px, px, px, px));
const ev = { at: T0, m: 'KRW-AAA', px0: 1000, stopPct: 1, targetPct: 1.5, rt: 0.23, f: 0.5, d: 0.5, tags: 's', outcome: 'shadow' };
test('🪝 짝 채점: 같은 재시뮬 하나 · 못 사면 정확히 0 · 같은 봉에 체결+손절은 손절 · 체결 봉 고점(체결 전일 수 있음)은 안 셈 · 비용 같게', () => {
  const rt = 0.18, cost = 0.23 - rt;
  // B: 시작 봉에 세 깊이 모두 체결될 만큼(985) 내려감 → 0.25·0.5배는 같은 봉 손절, 0.75배(992.5, 손절 982.575)는 버팀 → 다음 봉 목표
  const before = [bar(T0 - 60e3, 1000, 1000, 980, 1000)]; // 시작 전 봉의 저점은 체결로 안 봄
  const B = [...flat(T0 - 11 * 60e3, 10, 1000), ...before, bar(T0, 1000, 1000, 985, 999), bar(T0 + 60e3, 999, 1010, 998, 1009), ...flat(T0 + 2 * 60e3, 100, 1009)];
  const s = E.scoreChase(ev, B, rt);
  const now = simTrade(B, 1000, T0, { stopPct: 1, targetPct: 1.5, rtPct: rt }).pct - cost;
  assert.equal(s.now, +now.toFixed(3)); assert.equal(s.now, -1.23, '바로 샀다면 손절 −1% − 실제 왕복 0.23%');
  assert.equal(s.fl, 7, '세 깊이 모두 체결');
  assert.deepEqual(s.df, [0, 0, 2.5], '0.25·0.5배: 같은 봉 손절(−1.23) = 바로와 같음 · 0.75배: 목표 +1.27');
  // 못 산 깊이 = 정확히 0 (차이 = −바로)
  const A = [...flat(T0 - 10 * 60e3, 10, 1000), bar(T0, 1000, 1001, 997, 998), ...flat(T0 + 60e3, 4, 998), bar(T0 + 5 * 60e3, 998, 998, 960, 990), ...flat(T0 + 6 * 60e3, 100, 1020)];
  const a = E.scoreChase(ev, A, rt);
  assert.equal(a.fl, 1, '0.25배(997.5)만 체결 · 5분 뒤 봉(960)은 대기 밖');
  assert.equal(a.df[1], +(-a.now).toFixed(3)); assert.equal(a.df[2], +(-a.now).toFixed(3));
  // C: 시작 봉 고점 1020(목표 넘음)은 체결(997.5) 전일 수 있음 → 그 봉에선 종가(995)까지만 · 바로 산 쪽은 예전 그대로 그 봉 목표
  const C = [...flat(T0 - 10 * 60e3, 10, 1000), bar(T0, 1000, 1020, 993, 995), ...flat(T0 + 60e3, 100, 995)];
  const c = E.scoreChase(ev, C, rt);
  assert.equal(c.now, 1.27, '바로 산 쪽: 목표 +1.5% − 0.23%');
  assert.equal(c.fl, 3, '0.25·0.5배 체결 (993 ≤ 994.7) · 0.75배(992.2) 안 옴');
  assert.ok(c.now + c.df[0] < 1, `0.25배는 그 봉 고점으로 목표 안 셈: ${c.now + c.df[0]}`);
  // 보정(bias)은 재시뮬 쪽만: 못 산 깊이는 0 그대로
  const cb = E.scoreChase(ev, C, rt, 0.1);
  assert.equal(cb.now, +(c.now - 0.1).toFixed(3)); assert.equal(+(cb.now + cb.df[0]).toFixed(3), +(c.now + c.df[0] - 0.1).toFixed(3)); assert.equal(+(cb.now + cb.df[2]).toFixed(3), 0);
  assert.equal(E.scoreChase(ev, flat(T0, 10, 1000), rt), null, '봉이 모자라면 채점 안 함');
});

test('🪝 기록: 75분 뒤 채점 · 기다리던 것은 산/못 산 걸로 · 16시간 넘게 못 한 건 버림 · 작게', () => {
  reset();
  E.logChase({ ...ev, outcome: 'wait' });
  assert.equal(E.chaseDue(T0 + 74 * 60e3).length, 0); assert.equal(E.chaseDue(T0 + 76 * 60e3).length, 1);
  assert.equal(E.chaseSet({ at: T0, m: 'KRW-AAA' }, 'buy'), true);
  assert.equal(E.chaseSet({ at: T0, m: 'KRW-AAA' }, 'miss'), false, '한 번만');
  E.logChase({ ...ev, at: T0 + 1000, outcome: 'wait', dw: 'w1' });
  E.saveChaseScore(T0 + 1000, 'KRW-AAA', { now: 0.2, df: [0, -0.2, -0.2], fl: 1 });
  assert.equal(E.chaseLog()[1].outcome, 'miss', '대기 작전과 합친 것: 안 샀으면 못 산 것');
  assert.equal(E.chaseSet({ dw: 'w1' }, 'buy'), false);
  E.saveChaseScore(T0, 'KRW-AAA', null);
  assert.equal(E.chaseLog().length, 1, '봉이 모자라 못 채점한 건 버림');
  E.logChase({ ...ev, at: T0 + 17 * 3600e3, outcome: 'shadow' });
  assert.equal(E.chaseLog().length, 2, '채점된 것은 그대로');
  E.logChase({ ...ev, at: T0 + 1e3 * 3600e3 + 5, outcome: 'shadow' }, T0 + 1e3 * 3600e3 + 5);
  assert.equal(E.chaseLog().filter(x => x.df == null).length, 1, '16시간 넘게 채점 못 한 건 버림');
  assert.ok(JSON.stringify(E.chaseLog()[0]).length < 200, JSON.stringify(E.chaseLog()[0]));
  const st = E.chaseStats(E.chaseLog());
  assert.equal(st.n, 1); assert.equal(st.miss, 1); assert.equal(st.rows[0].w, 0.2); assert.equal(st.rows[1].w, 0); assert.equal(st.rows[0].fill, 100); assert.equal(st.rows[1].fill, 0);
});

test('🪝 깊이 고르기 · 쉼 · 히스테리시스: 15건부터 · 0.5배보다 0.03%p 넘게 나을 때만 바꿈 · 가장 나은 깊이도 손해면 3일 쉼 (쉬는 동안 그림자로 다시)', () => {
  reset();
  assert.equal(E.chaseTune(many(14, i => pair(i, [0.5, 0, 0]))).f, 0.5, '14건');
  assert.equal(E.chaseTune(many(15, i => pair(i, [0.02, 0, -0.1]))).f, 0.5, '+0.02%p 는 안 바꿈');
  const t = E.chaseTune(many(15, i => pair(i, [0.1, 0.05, -0.1])));
  assert.equal(t.f, 0.25, '0.05%p 나음 → 0.25배'); assert.match(t.why, /0.25배가 0.5배보다 평균 0.05%p 나음/);
  assert.equal(E.chaseTune(many(15, i => pair(i, [-0.29, -0.3, -0.28]))).f, 0.5, '0.75배가 가장 낫지만 0.02%p 뿐 → 0.5배');
  assert.equal(E.chaseTune(many(15, i => pair(i, [-0.3, -0.33, -0.3]))).f, 0.25, '딱 0.03%p 도 바꿈 (소수 오차 없이)');
  assert.equal(E.chaseTune(many(15, i => pair(i, [0.1, 0.02, -0.1]))).f, 0.25, '0.08%p 나음 → 0.25배');
  assert.equal(E.chaseTune([...many(30, i => pair(i, [-1, -1, -1])), ...many(30, i => pair(30 + i, [0.1, 0, 0]))]).f, 0.25, '최근 30건만');
  // 쉼
  const now = T0 + 1e7, bad = many(15, i => pair(i, [-0.2, -0.1, -0.3]));
  const off = E.chaseOff(now, bad);
  assert.equal(off.until, now + 3 * 86400e3); assert.match(off.why, /가장 나은 깊이\(0.5배\)로 기다려도 바로 사기보다 평균 -0.10%p 손해/);
  S.save('preds', teamRows(30, -0.5, 30, 0.1));
  const g = E.chaseGate(cfg, now + 1, { list: [...bad, ...many(15, i => pair(20 + i, [0.5, 0.5, 0.5]))] });
  assert.equal(g.on, false, '3일 동안은 좋아져도 쉼'); assert.equal(g.off.until, off.until);
  assert.equal(E.chaseGate(cfg, off.until + 1, { list: bad }).on, false, '3일 뒤에도 그대로 손해면 3일 더');
  const g2 = E.chaseGate(cfg, off.until + 3 * 86400e3 + 2, { list: [...bad, ...many(15, i => pair(20 + i, [0.3, 0.3, 0.3]))] });
  assert.equal(g2.on, true, '쉬는 동안 쌓인 그림자 짝이 좋으면 다시 켬');
  assert.equal(E.chaseOff(off.until + 3 * 86400e3 + 3, many(15, i => pair(i, [0, -0.1, -0.1]))), null, '가장 나은 깊이가 0이면 쉬지 않음');
});

test('🪝 관문: 후보 기록(각 30건)이 근거 · 추격이 안 나쁘면 끔(전제) · 모자라면 짝 15건 · 그다음 산 거래(각 10건) · 다 모자라면 근거 없음(예전대로)', () => {
  reset();
  const pr = E.chasePremise(teamRows(30, -0.5, 30, 0.1));
  assert.deepEqual(pr, { n1: 30, n0: 30, a1: -0.5, a0: 0.1, ok: true, t: -99, sig: true });
  assert.equal(E.chaseGate(cfg, T0, { preds: teamRows(30, -0.5, 30, 0.1), list: [] }).on, true);
  const p2 = E.chaseGate(cfg, T0, { preds: teamRows(30, 0.2, 30, 0.1), list: [] });
  assert.equal(p2.on, false); assert.equal(p2.premise, 1); assert.match(p2.why, /안 나빠/);
  assert.equal(E.chaseGate(cfg, T0, { preds: teamRows(30, 0.2, 30, 0.1), list: many(15, i => pair(i, [0.5, 0.5, 0.5])) }).on, false, '전제가 틀리면 짝이 좋아도 끔');
  // 후보 판정: vw·r30 이 있으면 태그 그대로 (15분 +1.2% 여도 30분 +0.5% · VWAP +0.3% 면 추격 아님)
  assert.equal(E.chaseRow({ r15: 1.2, vw: 0.3, r30: 0.5, rsi: 50 }), false);
  assert.equal(E.chaseRow({ r15: 0.1, vw: 0.9, r30: 0.2 }), true);
  assert.equal(E.chaseRow({ r15: 0.2, pos: 86 }), true, '대신 쓰는 값: 1시간 범위 85%↑');
  assert.equal(E.chaseRow({ rsi: null }), false, '없는 값은 건너뜀');
  assert.equal(E.chasePremise([...teamRows(30, -0.5, 30, 0.1), { src: 'ZEN', rk: { r15: 2 }, xr: -9 }, { src: 'TEAM', rk: { r15: 2 }, xr: null }, { src: 'TEAM', rk: { r15: 2 }, xr: -9, expired: true }]).a1, -0.5, '점수판·채점된 것만');
  // 후보 기록이 모자람 → 짝 15건(가장 나은 깊이 ≥ 0)이면 켬
  const thin = teamRows(29, -0.5, 30, 0.1);
  assert.equal(E.chasePremise(thin).ok, null);
  assert.equal(E.chaseGate(cfg, T0, { preds: thin, list: many(15, i => pair(i, [0.1, 0, 0])), ts: [] }).on, true);
  // 그다음 산 거래: 추격 태그 거래가 나머지보다 나쁨 (각 10건 · 같은 모드 · 눌림으로 산 거래는 뺌)
  const tr = (i, sit, pct, o = {}) => ({ at: new Date(T0 + i * 60e3).toISOString(), mode: 'dry', market: 'KRW-AAA', sit, pct, ...o });
  const ts = many(10, i => [tr(2 * i, ['surge'], -1), tr(2 * i + 1, ['breakout'], 0.1)]).flat();
  const g = E.chaseGate(cfg, T0, { preds: thin, list: [], ts });
  assert.equal(g.on, true); assert.match(g.why, /산 거래 중 추격 10건 -1% < 나머지 10건 \+0.1% \(t -99\)/);
  const n = E.chaseGate(cfg, T0, { preds: thin, list: [], ts: [...ts.slice(1), tr(40, ['surge'], -1, { px0: 1000 }), tr(41, ['surge'], -1, { mode: 'live' })] });
  assert.equal(n.on, false); assert.equal(n.none, 1); assert.match(n.why, /짝 0\/15건/);
  assert.equal(E.chaseGate(cfg, T0, { preds: [], list: [], ts: [...many(10, i => tr(i, ['surge'], 0.5)), ...many(10, i => tr(20 + i, [], 0.1))] }).none, 1, '산 거래에서 추격이 안 나쁘면 근거 없음');
  for (const c of [{ chaseWait: false }, { mode: 'hand' }]) assert.equal(E.chaseGate({ ...cfg, ...c }, T0, { preds: teamRows(30, -0.5, 30, 0.1), list: [] }).on, false, JSON.stringify(c));
});

// ── 엔진
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: true, driftWait: true });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  let n = 0;
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: typeof px === 'function' ? px(n++) : px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  e.setPx = v => { px = v; };
  return { e, said, logs };
}
const res = (o = {}, pk = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ret30m: 1.5 }, f: { atrPct: 1 }, ...pk },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

test('🪝 매수 결정(30분 +1.5% 급등): 켜졌으면 ⏳ 확인 매수 대신 0.35% 아래 대기 하나 · ⭐도 예외 없음(이유만 기록) · 오면 삼(부검 기준 원래 값) · 안 오면 안 삼', async () => {
  reset(); premOn();
  const a = await engine(1000);
  a.e.cfg.confirmEntry = true; // 예전엔 확인 매수로 갔을 상황
  assert.equal(await a.e.propose(res({ strong: true })), 'buy');
  const p = a.e.st.pending, d = p.dip;
  assert.equal(p.confirm, undefined, '확인 매수는 안 함 (대기 하나)');
  assert.equal(d.chase, 1); assert.equal(d.d, 0.35); assert.equal(d.f, 0.5); assert.ok(Math.abs(d.px - 996.5) < 1e-9);
  assert.equal(d.until - d.since, 5 * 60e3);
  assert.equal(a.e.st.waits.length, 0); assert.equal(a.e.st.positions.length, 0);
  assert.ok(a.said.some(t => t === '🪝 에이: 이미 많이 오른 뒤라 바로 안 사고 0.35% 아래 996.5원에 오면 삽니다 (5분).'), a.said.join('\n'));
  const l = E.chaseLog();
  assert.equal(l.length, 1);
  assert.deepEqual({ ...l[0], at: 0 }, { at: 0, m: 'KRW-AAA', px0: 1000, stopPct: 0.7, targetPct: 1.2, rt: J.roundTrip(a.e.cfg, 'KRW-AAA', 0.05), f: 0.5, d: 0.35, tags: 's', sure: 'star', outcome: 'wait' });
  assert.equal(l[0].at, d.since);
  // 3초마다 시세: 996.5 이하면 삼
  a.e.setPx(996);
  assert.equal(await a.e.checkDip(), 'buy');
  const pos = a.e.st.positions[0];
  assert.equal(pos.entry > 0, true); assert.equal(pos.px0, 1000); assert.equal(pos.t0, d.since); assert.equal(pos.dipD, 0.35);
  assert.equal(E.chaseLog()[0].outcome, 'buy');
  assert.ok(a.said.some(t => /^🪝 에이 996원, 기다리던 가격에 왔어요/.test(t)));
  // 안 오면: 5분 뒤 안 삼 · 🔬 부검 '눌림 못 산 것' 유령은 안 남김 (부검 dip02·dip03 시험이 안 섞이게) · 결과 'chasewait'
  reset(); premOn();
  const b = await engine(1000);
  await b.e.propose(res());
  const db = b.e.st.pending.dip;
  b.e.setPx(999);
  assert.equal(await b.e.checkDip(db.since + 4 * 60e3), null);
  assert.equal(await b.e.checkDip(db.until + 1), 'cancel');
  assert.equal(b.e.st.pending, null); assert.equal(b.e.st.positions.length, 0);
  assert.deepEqual(ghosts(), [], '부검 유령 없음');
  assert.equal(S.load('outcomes', []).at(-1).reason, 'chasewait');
  assert.equal(E.chaseLog()[0].outcome, 'miss');
  assert.ok(b.said.some(t => t === '🪝 에이: 5분 동안 996.5원까지 안 내려와서 안 삽니다 (추격 매수 대기).'), b.said.join('\n'));
  assert.equal(J.OUTCOME_LABEL.chasewait[0], '🪝 추격 매수 대기');
});

test('🪝 🔬 부검 눌림과 겹치면 더 깊은 값 하나 · 부검 값이 더 깊으면 그 대기 그대로라 부검 유령도 남김', async () => {
  // 손절 0.5% → 추격 0.25% < 부검 0.3% → 0.3%
  reset(); premOn(); S.save('autRules', { active: ['dip03'] });
  const a = await engine(1000);
  assert.equal(await a.e.propose(res({ plan: { stop_price: 995, target_price: 1010 } })), 'buy');
  const d = a.e.st.pending.dip;
  assert.equal(d.d, 0.3); assert.equal(d.aut, 0.3); assert.equal(d.chase, 1); assert.ok(Math.abs(d.px - 997) < 1e-9);
  assert.equal(E.chaseLog()[0].d, 0.25, '짝은 추격 깊이 그대로');
  assert.match(a.said.find(t => t.startsWith('🪝')), /0.3% 아래 997원에 오면 삽니다 \(5분\)\. 🔬 부검 규칙\(0.3%\)과 겹쳐 더 깊은 값 하나로/);
  assert.ok(!a.said.some(t => t.startsWith('🔬 에이: 부검 규칙대로')), '부검 대기를 따로 안 세움');
  a.e.setPx(999);
  assert.equal(await a.e.checkDip(d.until + 1), 'cancel');
  const g = ghosts();
  assert.equal(g.length, 1); assert.equal(g[0].kind, 'dipmiss'); assert.equal(g[0].d, 0.3);
  // 손절 0.7% → 추격 0.35% > 부검 0.3% → 0.35%, 안 오면 부검 유령 없음
  reset(); premOn(); S.save('autRules', { active: ['dip03'] });
  const b = await engine(1000);
  await b.e.propose(res());
  const db = b.e.st.pending.dip;
  assert.equal(db.d, 0.35); assert.equal(db.aut, 0.3);
  b.e.setPx(999);
  await b.e.checkDip(db.until + 1);
  assert.deepEqual(ghosts(), []);
  // 부검 dip 시험 읽는 곳: 유령이 없으니 그대로 (못 산 것 0건)
  const r = testRule(RULES.find(x => x.id === 'dip03'), withGhosts([], ghosts(), 'dry'), {});
  assert.equal(r.blocked, 0);
});

test('🪝 ⏱ 회의 중 오른 코인 대기와 겹치면 대기 하나 (더 낮은 값) · 그 작전으로 살 땐 또 안 기다림 · 짝은 ⏱ 작전으로 이어짐', async () => {
  reset(); premOn();
  S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });
  // +0.25% (손절 0.7%의 0.36배) → ⏱ 회의 가격 1000 vs 🪝 1002.5 × (1 − 0.35%) = 999.0 → 999.0 하나
  const a = await engine(1002.5);
  assert.equal(await a.e.propose(res()), 'driftwait');
  assert.equal(a.e.st.pending, null, '회의를 막지 않음 (대기 작전 목록)');
  assert.equal(a.e.st.waits.length, 1);
  const w = a.e.st.waits[0], cpx = 1002.5 * (1 - 0.35 / 100);
  assert.equal(w.entry, +cpx.toPrecision(8)); assert.equal(w.approved, true); assert.equal(w.dropPct, 0.35); assert.ok(w.dw);
  const l = E.chaseLog();
  assert.equal(l.length, 1); assert.equal(l[0].dw, w.dw); assert.equal(l[0].px0, 1002.5); assert.equal(l[0].outcome, 'wait');
  assert.equal(E.driftLog()[0].ch, 1);
  assert.match(a.said.find(t => t.startsWith('⏱')), /쫓아 사지 않고 998\.991원\(🪝 이미 많이 오른 뒤라 0.35% 아래\)에 오면 삽니다/);
  // +0.4%: 회의 가격(1000)이 🪝 값(1000.49)보다 낮음 → 회의 가격 하나
  reset(); premOn(); S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });
  const b = await engine(1004);
  assert.equal(await b.e.propose(res()), 'driftwait');
  assert.equal(b.e.st.waits[0].entry, 1000); assert.equal(b.e.st.waits[0].dropPct, 0.4);
  assert.match(b.said.find(t => t.startsWith('⏱')), /회의 가격으로 돌아오면 삽니다\. 🪝 추격 대기\(0.35% 아래\)보다 낮아 이 값 하나로/);
  // 그 작전 값에 와서 살 때(via wait · dw): 🪝 대기 또 안 함 → 바로 삼 · 짝은 '삼'
  const dw = b.e.st.waits[0].dw;
  const c = await engine(1000);
  assert.equal(await c.e.propose(res({ dw, via: 'wait' })), 'buy');
  assert.equal(c.e.st.positions.length, 1); assert.equal(c.e.st.pending, null);
  assert.equal(E.chaseLog().length, 1, '새 짝 없음');
  assert.equal(E.chaseLog()[0].outcome, 'buy');
  // 🪝 꺼짐이면 ⏱ 그대로 (짝 없음)
  reset(); premOn(); S.save('driftGate', { dry: { at: Date.now() - 1000, why: 'x' } });
  const d = await engine(1002.5); d.e.cfg.chaseWait = false;
  assert.equal(await d.e.propose(res()), 'driftwait');
  assert.equal(d.e.st.waits[0].entry, 1000); assert.equal(E.chaseLog().length, 0); assert.equal(E.driftLog()[0].ch, undefined);
});

test('🪝 ⚙ 끔 = 예전 그대로 (⏳ 확인 매수 켬이면 그것 · 아니면 바로 삼, 짝도 없음) · 관문이 닫히면 예전 그대로 + 그림자 짝', async () => {
  reset(); premOn();
  const a = await engine(1000); a.e.cfg.chaseWait = false; a.e.cfg.confirmEntry = true;
  assert.equal(await a.e.propose(res()), 'buy');
  assert.ok(a.e.st.pending.confirm, '⏳ 확인 매수'); assert.equal(a.e.st.pending.dip, undefined);
  const b = await engine(1000); b.e.cfg.chaseWait = false;
  assert.equal(await b.e.propose(res()), 'buy');
  assert.equal(b.e.st.positions.length, 1, '확인 매수 끔(기본)이면 바로 삼');
  assert.equal(E.chaseLog().length, 0, '⚙ 끔이면 기록도 안 함');
  // 근거 없음 (후보 기록·짝·산 거래 모두 모자람) → 예전 그대로 + 그림자
  reset();
  const c = await engine(1000);
  assert.equal(await c.e.propose(res()), 'buy');
  assert.equal(c.e.st.positions.length, 1);
  assert.equal(E.chaseLog().length, 1); assert.equal(E.chaseLog()[0].outcome, 'shadow');
  assert.ok(c.logs.some(t => /🪝 추격 매수 대기 안 씀 \(후보 기록 추격 0·나머지 0건/.test(t)), c.logs.join('\n'));
  // 쉬는 중 → 예전 그대로(확인 매수) + 그림자
  reset(); premOn(); S.save('chaseOff', { until: Date.now() + 86400e3, why: 'x' });
  const d = await engine(1000); d.e.cfg.confirmEntry = true;
  await d.e.propose(res());
  assert.ok(d.e.st.pending.confirm); assert.equal(E.chaseLog()[0].outcome, 'shadow');
  // 추격 태그 없으면 아무것도 안 함
  reset(); premOn();
  const f = await engine(1000);
  await f.e.propose(res({}, { sf: { m5: { atrPct: 0.4 }, ret30m: 0.5 } }));
  assert.equal(f.e.st.positions.length, 1); assert.equal(E.chaseLog().length, 0);
});

test('🪝 그림자 채점 (5분마다): 75분 지난 짝을 1분봉으로 · 점수판 기록에 VWAP·30분 등락', async () => {
  reset();
  const at = Date.now() - 80 * 60e3, t0 = Math.floor(at / 60e3) * 60e3;
  E.logChase({ at: t0, m: 'KRW-AAA', px0: 1000, stopPct: 1, targetPct: 1.5, rt: 0.23, f: 0.5, d: 0.5, tags: 's', outcome: 'wait' });
  const a = await engine(1000);
  const raw = [...many(10, i => [t0 - (10 - i) * 60e3, 1000, 1000, 1000, 1000]), [t0, 1000, 1000, 985, 999], [t0 + 60e3, 999, 1010, 998, 1009], ...many(100, i => [t0 + (2 + i) * 60e3, 1009, 1009, 1009, 1009])]
    .map(([ms, o, h, l, c]) => ({ candle_date_time_kst: kst(ms), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }));
  a.e.api.candles = async () => raw;
  await a.e.shadowScore(Date.now());
  const s = E.chaseLog()[0];
  assert.deepEqual(s.df, [0, 0, 2.5]); assert.equal(s.fl, 7); assert.equal(s.outcome, 'miss');
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /rk: this\.rkPlus\(b, \{ \.\.\.b\.rk, \.\.\.chaseRk\(snap\.picks\.find\(p => p\.market === b\.market\)\?\.sf\) \}, snap, reOf\)/); // 🧮 rkPlus: 없는 칸만 더함 (있는 키 그대로 · 판 지 몇 분은 기록 단계에서 한 번 읽은 reOf)
});

test('🪝 ⚙ 스위치 · 카드 (자료 없어도 그려짐) · 결재 카드 문구', async () => {
  assert.equal(S.DEFAULT_SETTINGS.chaseWait, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<select name="chaseWait"><option value="true">켬[^<]*<\/option><option value="false">끔/);
  assert.match(html, /🪝 추격 매수는 눌림 기다리기/);
  assert.match(html, /<h2>🪝 추격 매수 대기<\/h2>.*<div id="chasecard"><\/div>/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.chaseWait\.value = String\(c\.chaseWait !== false\)/);
  assert.match(main, /c\.chaseWait = f\.elements\.chaseWait\.value !== 'false'/);
  assert.match(main, /\$\('#chasecard'\)\.innerHTML = chaseHtml\(\)/);
  assert.match(main, /p\.dip\?\.chase \? '🪝 추격 매수 대기 \(결재 아님\)'/);
  // main.js 의 chaseHtml 을 그대로 꺼내 빈 기록으로 그림
  const i = main.indexOf('function chaseHtml('), j = main.indexOf('\nfunction ', i + 10);
  const mk = new Function('chaseGate', 'chaseStats', 'CHASE', 'esc', 'signCls', 'engine', `${main.slice(i, j)}; return chaseHtml;`);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), cls = n => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
  reset();
  const h0 = mk(E.chaseGate, E.chaseStats, E.CHASE, esc, cls, { cfg })();
  assert.match(h0, /아직 채점된 추격 매수가 없습니다/); assert.match(h0, /근거 없음 \(예전대로\)/); assert.match(h0, /추격 매수 0건/);
  assert.match(mk(E.chaseGate, E.chaseStats, E.CHASE, esc, cls, { cfg: { ...cfg, chaseWait: false } })(), /꺼짐 \(예전대로\): ⚙에서 꺼짐/);
  premOn(); S.save('chaseLog', many(3, i => pair(i, [0.1, -0.2, -0.3], { outcome: i ? 'miss' : 'buy' })));
  const h1 = mk(E.chaseGate, E.chaseStats, E.CHASE, esc, cls, { cfg })();
  assert.match(h1, /✓ 켜짐: 손절 폭 ×0.5 아래에서 5분/); assert.match(h1, /<td>손절×0.25<\/td><td class="up">\+0.1%<\/td><td class="up">\+0.2%<\/td>/);
  assert.match(h1, /기다려서 삼 1 · 안 와서 안 삼 2/);
  S.save('chaseOff', { until: Date.now() + 3600e3, n: 16, f: 0.75, avg: -0.123 });
  assert.match(mk(E.chaseGate, E.chaseStats, E.CHASE, esc, cls, { cfg })(), /⛔ .*까지 쉼 \(예전대로\): 짝 16건: 가장 나은 깊이\(0.75배\)로 기다려도 바로 사기보다 평균 -0.12%p 손해/);
});
