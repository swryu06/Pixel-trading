// 🛡 보호 장치 (v158): 지금 모드 거래만 · 진짜 손실만 셈 · 7일 코인 규칙 24시간 끝 · 👻 막은 순간 유령 · 유령 성적으로 자동 풀기/되돌리기
import test from 'node:test';
import assert from 'node:assert/strict';
import { protectBlock, protectHits, coinHits, coinProtect, isLoss, protectTrades, PROTECT } from '../../app/js/risk.js';
PROTECT.streakN = 2; // 옛 장치 확인 테스트는 2번 기준으로 (실제 기본은 3번 · streak3.test.mjs)
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { addGhost, ghosts, autopsyRun, PROT_GHOST, PROT_KEEP } from '../../app/js/autopsy.js';
import * as PG from '../../app/js/protgate.js';
import * as F from '../../app/js/famcrit.js'; // 🔧 v176 검사: 풀기 증명을 journal 에 끼움

globalThis.fetch = async () => ({ ok: false, json: async () => ({}) }); // 바이낸스 공개 시세: 테스트에선 없음
const NOW = Date.parse('2026-12-20T03:00:00Z');
const T = (minAgo, o = {}) => ({ at: new Date(NOW - minAgo * 60e3).toISOString(), market: 'KRW-A', name: '에이', pnl: -1000, pct: -1, stopPct0: 0.8, mode: 'live', ...o });
const cfgL = { capitalKRW: 1e6, dailyLossPct: 2, mode: 'live' };
const reset = () => { for (const k of ['journal', PROT_GHOST, 'protOff', 'protN', 'outcomes', 'autGhost', 'autopsy', 'autRules']) S.save(k, k === 'protOff' || k === 'protN' || k === 'autopsy' ? {} : k === 'autRules' ? { active: [] } : []); };

test('🛡 가상·직접 주문 거래는 실전을 막지 않음 (지금 모드만)', () => {
  const dry = [T(50, { mode: 'dry' }), T(20, { mode: 'dry', market: 'KRW-B' }), T(10, { mode: 'hand', market: 'KRW-C' })];
  assert.equal(protectBlock(dry, cfgL, 'KRW-A', NOW), '', '가상 손실 2번 + 직접 주문 손실이어도 실전은 그대로');
  assert.match(protectBlock(dry, { ...cfgL, mode: 'dry' }, '', NOW), /손실 2번이라/, '가상 모드에선 가상 거래로 막음');
  assert.deepEqual(protectTrades([{ at: 'x' }, { at: 'y', mode: 'live' }], { mode: 'dry' }).length, 1, '모드 없는 예전 기록은 가상');
});

test('🛡 진짜 손실만 셈: 처음 손절 폭의 절반보다 더 잃은 거래 (본전·20분 점검 정리는 안 셈)', () => {
  assert.equal(isLoss({ pct: -0.3, pnl: -300, stopPct0: 0.8 }), false, '−0.3% < 0.4% (손절 0.8의 절반)');
  assert.equal(isLoss({ pct: -0.4, pnl: -400, stopPct0: 0.8 }), false, '딱 절반은 안 셈');
  assert.equal(isLoss({ pct: -0.41, pnl: -410, stopPct0: 0.8 }), true);
  assert.equal(isLoss({ pnl: -1 }), true, '손절 폭 없는 예전 기록은 손익 < 0');
  assert.equal(isLoss({ pct: -1, pnl: -1000, stopPct0: 0.8, gone: true }), false, '🧹 수동 정리는 안 셈');
  const scratch = [T(50, { pct: -0.2, pnl: -200, why: 'scalptime' }), T(20, { pct: -0.15, pnl: -150, market: 'KRW-B' })];
  assert.equal(protectBlock(scratch, cfgL, '', NOW), '', '작은 손실 2번은 연속 손실 아님');
  assert.equal(protectBlock(scratch, cfgL, 'KRW-A', NOW), '', '작은 손실은 쿨다운도 아님');
  assert.match(protectBlock([T(50), T(20, { market: 'KRW-B' })], cfgL, '', NOW), /90분 안에 손실 2번이라 40분 쉽니다/);
  // 🧹 수동 정리: 연속 손실·코인 규칙엔 안 쓰고, 며칠 낙폭(실제 돈)엔 셈
  const gone = [T(50, { gone: true, pnl: -25000 }), T(20, { gone: true, pnl: -20000, market: 'KRW-B' })];
  assert.deepEqual(protectHits(gone, cfgL, 'KRW-A', NOW).map(h => h.rule), ['dd']);
});

test('🛡 자주 잃는 코인: 진짜 손실 2번↑ · 합계 손실 ≥ 자본 0.05% · 손실 크기만큼 4~22시간 (🔧 점검)', () => {
  const done = [T(3000, { pnl: -5000 }), T(1500, { pnl: -2000 }), T(600, { pnl: 2000, pct: 0.5 })]; // 합계 −5,000원 = 자본 0.5% → 22시간
  assert.deepEqual(coinHits(done, 'KRW-A', NOW, PROTECT, 1e6).map(h => h.rule), ['week']);
  assert.match(coinProtect(done, 'KRW-A', NOW, PROTECT, {}, 1e6), /12시간 쉽니다/);
  assert.equal(coinProtect(done, 'KRW-A', NOW + 12 * 3600e3, PROTECT, {}, 1e6), '', '마지막 거래 뒤 22시간 지나면 다시 봄 (쉬는 코인은 새 거래가 없어 끝이 없던 것)');
  assert.equal(coinProtect([T(3000, { pnl: -5000 }), T(600, { pnl: 2000, pct: 0.5 })], 'KRW-A', NOW, PROTECT, {}, 1e6), '', '진짜 손실 1번은 안 쉼');
  const scratches = [T(3000, { pnl: -300, pct: -0.3 }), T(600, { pnl: -200, pct: -0.2 })];
  assert.equal(coinProtect(scratches, 'KRW-A', NOW, PROTECT, {}, 1e6), '', '합계 손실이어도 작은 손실뿐이면 안 쉼');
  // run2: −14원 합계 · 5번 중 4번 이김 → 안 쉼 (예전엔 22시간)
  const small = [T(3000, { pnl: -400, pct: -1 }), T(2000, { pnl: 100, pct: 0.3 }), T(1500, { pnl: 90, pct: 0.3 }), T(900, { pnl: 100, pct: 0.3 }), T(600, { pnl: 96, pct: 0.3 })];
  assert.equal(coinProtect(small, 'KRW-A', NOW, PROTECT, {}, 1e6), '', '−14원은 안 쉼');
  // 작은 손실(0.06%)은 4시간 쯤만
  const lit = [T(200, { pnl: -400, pct: -1 }), T(100, { pnl: -200, pct: -0.5 })];
  const h = coinHits(lit, 'KRW-A', NOW, PROTECT, 1e6).find(x => x.rule === 'week'); assert.ok(h); assert.match(h.why, /3시간 쉽니다/, '4시간 − 지난 100분');
  assert.equal(PROTECT.coinMaxRestH, 22);
});

test('🛡 같은 코인 2분 안에 판 코드 몫 + 회의 몫은 손실 한 번 (🔧 점검)', () => {
  const two = [T(20, { market: 'KRW-X', pnl: -800, pct: -0.9 }), T(19, { market: 'KRW-X', pnl: -900, pct: -0.95 })];
  assert.equal(protectBlock(two, cfgL, '', NOW), '', '같은 코인 1분 안 두 줄 = 1번 → 연속 손실 아님');
  assert.match(protectBlock([...two, T(10, { market: 'KRW-Y' })], cfgL, '', NOW), /손실 2번이라/, '다른 코인 손실이 더 있으면 2번');
  assert.match(protectBlock([T(20, { market: 'KRW-X' }), T(15, { market: 'KRW-X' })], cfgL, '', NOW), /손실 2번이라/, '5분 떨어지면 따로');
  assert.equal(coinProtect(two, 'KRW-X', NOW + 3 * 3600e3, PROTECT, {}, 1e6), '', '한 사건 → 7일 쉼(2번↑) 아님');
});

test('🛡 풀린 규칙(off)은 안 막고, 다른 규칙은 그대로', () => {
  const ts = [T(50, { market: 'KRW-B' }), T(20)];
  assert.deepEqual(protectHits(ts, cfgL, 'KRW-A', NOW).map(h => h.rule), ['streak', 'cool']);
  assert.match(protectBlock(ts, cfgL, 'KRW-A', NOW, PROTECT, { streak: true }), /20분 전에 손실/, '연속 손실이 풀려도 쿨다운은 막음');
  assert.equal(protectBlock(ts, cfgL, 'KRW-A', NOW, PROTECT, { streak: true, cool: true }), '');
  assert.equal(coinProtect(ts, 'KRW-A', NOW, PROTECT, { cool: true }), '');
});

const gh = (rule, pct, i, mode = 'live') => ({ kind: 'protect', type: rule, market: `KRW-G${i}`, at: NOW - (200 - i) * 60e3, price: 100, stopPct: 0.8, targetPct: 1.6, mode, sim: pct + 0.01, pct });
// 날짜로 퍼진 유령: i 번째 → 10일 전부터 하루 4건 (base 기준)
const ghD = (rule, pct, i, base = NOW, mode = 'live') => ({ ...gh(rule, pct, i, mode), at: base - (10 - Math.floor(i / 4)) * 86400e3 + (i % 4) * 3600e3 });
const DAY = 86400e3;
test('🛡 유령 성적으로 자동 풀기 (🔧 v176 검사): 날짜 평균 · 📋 전체 기준 · 새 날짜로 2번 연속 → 풂 · 풀린 뒤 시험 기간 · 마이너스가 되면 다시 켬', () => {
  reset();
  const cfg = { mode: 'live' };
  // 하루 안의 30건은 t 가 아무리 커도 날짜 1개라 안 풂 (예전엔 바로 풀림)
  S.save(PROT_GHOST, Array.from({ length: 30 }, (_, i) => gh('cool', 0.3 + (i % 3) * 0.1, i)));
  assert.deepEqual(J.protState(cfg, NOW).off, {}, '날짜 1개');
  reset();
  const good = Array.from({ length: 40 }, (_, i) => ghD('cool', 0.4 + (Math.floor(i / 4) % 3) * 0.05 + (i % 4) * 0.01, i));
  S.save(PROT_GHOST, good.concat(Array.from({ length: 40 }, (_, i) => ghD('streak', -0.2 - (i % 3) * 0.1, i))));
  const a = J.protState(cfg, NOW);
  assert.deepEqual(a.off, {}, '첫 확인 (1/2)'); assert.equal(J.protStats('live').find(r => r.rule === 'cool').off, false);
  const st0 = S.load('protOff', {}).live.cool; assert.equal(st0.up, 1); assert.ok(st0.chk.t >= st0.chk.crit && st0.chk.B === 10, JSON.stringify(st0.chk));
  assert.equal(st0.chk.crit, +F.riskCrit(10, PG.protBase, 4).toFixed(2), '📋 전체 기준 · 규칙 4개로 나눔'); assert.ok(st0.chk.crit > PG.protBase(10));
  assert.deepEqual(J.protState(cfg, NOW + 3600e3).off, {}, '같은 날 다시 봐도 2번으로 안 셈');
  const b = J.protState(cfg, NOW + DAY);
  assert.deepEqual(b.off, { cool: true }, '새 날짜 2번 연속 → 풂 (연속 손실은 마이너스라 계속 켬)');
  assert.equal(b.changed.length, 1); assert.equal(b.changed[0].rule, 'cool'); assert.equal(b.changed[0].n, 40); assert.ok(b.changed[0].avg > 0);
  assert.deepEqual(J.protState(cfg, NOW + DAY).changed, [], '한 번만 알림');
  assert.deepEqual(J.protState({ mode: 'dry' }, NOW + DAY).off, {}, '모드마다 따로');
  assert.deepEqual(J.protState({ ...cfg, protectAuto: false }, NOW + DAY).off, {}, '자동 풀기를 끄면 다 켬');
  // 시험 기간: 풀린 뒤 새 날짜 5일 평균 ≤ 0 → 다시 켬 (최근 60건 t 는 아직 + 여도) · 4일이면 아직
  const rel = NOW + DAY, post = d => ({ ...gh('cool', -0.1, 300 + d), at: rel + (d + 1) * DAY });
  S.save(PROT_GHOST, ghosts(PROT_GHOST).concat([0, 1, 2, 3].map(post)));
  assert.deepEqual(J.protState(cfg, rel + 5 * DAY).off, { cool: true }, '4일은 아직');
  S.save(PROT_GHOST, ghosts(PROT_GHOST).concat([post(4)]));
  const c = J.protState(cfg, rel + 6 * DAY);
  assert.deepEqual(c.off, {}); assert.equal(c.changed[0].off, false); assert.equal(c.changed[0].why, 'prob'); assert.equal(c.changed[0].n, 5);
  // 다시 켠 뒤엔 그 뒤 유령으로만 다시 증명 (같은 기록으로 바로 안 풀림)
  J.protState(cfg, rel + 7 * DAY); J.protState(cfg, rel + 8 * DAY);
  assert.deepEqual(J.protState(cfg, rel + 9 * DAY).off, {}); assert.equal(S.load('protOff', {}).live.cool.chk.B, 0);
  // 오래 꺼져 있다 켜져도 (풀린 뒤 25일치가 한꺼번에) 처음 20일로 시험 기간을 봄
  reset();
  S.save('protOff', { live: { cool: { off: true, at: NOW } } });
  S.save(PROT_GHOST, Array.from({ length: 25 }, (_, d) => ({ ...gh('cool', d < 20 ? -0.05 : 0.5, 400 + d), at: NOW + (d + 1) * DAY })));
  assert.equal(J.protState(cfg, NOW + 30 * DAY).changed[0]?.why, 'prob', '예전엔 날짜가 20을 넘어 시험을 건너뜀');
  // 풀린 동안 '막았을' 순간 유령이 마이너스로 돌면 다시 켬 (최근 60건)
  reset();
  S.save('protOff', { live: { cool: { off: true, at: NOW } } });
  S.save(PROT_GHOST, Array.from({ length: 40 }, (_, i) => gh('cool', -0.5 - (i % 2) * 0.1, 100 + i)));
  const d = J.protState(cfg, NOW + 1);
  assert.deepEqual(d.off, {}); assert.equal(d.changed[0].off, false); assert.ok(d.changed[0].avg < 0); assert.equal(d.changed[0].why, 't');
  const rows = J.protStats('live');
  assert.deepEqual(rows.map(r => r.rule), ['streak', 'cool', 'week', 'dd']);
  const cool = rows.find(r => r.rule === 'cool');
  assert.equal(cool.n, 40); assert.ok(cool.avg < 0); assert.equal(cool.off, false); assert.ok(cool.t < 0);
  assert.equal(rows.find(r => r.rule === 'week').n, 0);
});

test('👻 보호 장치 유령은 따로 저장: 같은 코인·같은 규칙 30분에 한 번 · 규칙마다 최근 80건 (부검 유령을 안 밀어냄)', () => {
  reset();
  const g = { market: 'KRW-X', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live' };
  assert.ok(J.protGhost(g, 'cool', false, NOW));
  assert.equal(J.protGhost(g, 'cool', false, NOW + 10 * 60e3), null, '30분 안 같은 코인·같은 규칙');
  assert.ok(J.protGhost(g, 'week', false, NOW + 10 * 60e3), '다른 규칙은 따로');
  assert.equal(J.protGhost(null, 'streak'), null, '계획을 못 세우면 안 남김');
  assert.equal(J.protGhost({ ...g, mode: 'hand' }, 'streak'), null);
  assert.equal(ghosts().length, 0, '부검 유령 저장소는 그대로');
  for (let i = 0; i < 100; i++) addGhost({ ...g, market: `KRW-C${i}`, kind: 'protect', type: 'cool' }, NOW + i * 1000, PROT_GHOST);
  addGhost({ ...g, kind: 'protect', type: 'streak' }, NOW, PROT_GHOST);
  const gs = ghosts(PROT_GHOST);
  assert.equal(gs.filter(x => x.type === 'cool').length, PROT_KEEP);
  assert.equal(gs.filter(x => x.type === 'streak').length, 1); assert.equal(gs.filter(x => x.type === 'week').length, 1);
  assert.equal(gs.filter(x => x.type === 'cool').at(-1).market, 'KRW-C99', '최근 것을 남김');
});

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
test('👻 부검 돌 때 보호 장치 유령도 1분봉으로 채점 (비용 뺌)', async () => {
  reset();
  const T0 = NOW - 3 * 3600e3;
  S.save(PROT_GHOST, [{ kind: 'protect', type: 'streak', market: 'KRW-UP', at: T0, price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live' }, { kind: 'protect', type: 'cool', market: 'KRW-DN', at: T0, price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live' }]);
  const asked = [];
  const api = { candles: async m => { asked.push(m); return Array.from({ length: 80 }, (_, i) => { const p = m === 'KRW-UP' ? 100 + i * 0.05 : 100 - i * 0.05; return { candle_date_time_kst: kst(T0 + i * 60e3), opening_price: p, high_price: p * 1.0005, low_price: p * 0.9995, trade_price: p, candle_acc_trade_price: 1e6 }; }); } };
  await autopsyRun(api, [], 0.18, { now: NOW, wait: 0, mode: 'live' });
  assert.deepEqual(asked.sort(), ['KRW-DN', 'KRW-UP']);
  const gs = ghosts(PROT_GHOST);
  assert.ok(gs.find(g => g.type === 'streak').pct > 1, '목표가 닿음 (비용 뺌)');
  assert.ok(gs.find(g => g.type === 'cool').pct < -0.8, '손절 (비용 포함)');
  const rows = J.protStats('live');
  assert.equal(rows.find(r => r.rule === 'streak').n, 1); assert.ok(rows.find(r => r.rule === 'cool').avg < 0);
});

// ── 엔진: 정기 분석이 보호 장치에 막히면 🚦 기록 + 15분에 한 번 시세만 훑어 1등 후보 유령 · 회의 후보에서 뺀 코인 유령 ─────
const bars = (n, step) => { const t0 = Date.now() - n * step * 60e3; return Array.from({ length: n }, (_, i) => { const p = 1000 + Math.sin(i / 5) * 5 + i * 0.05; return { candle_date_time_kst: kst(t0 + i * step * 60e3), opening_price: p, high_price: p * 1.003, low_price: p * 0.997, trade_price: p, candle_acc_trade_price: 1e8, candle_acc_trade_volume: 1e5 }; }).reverse(); };
function fakeApi() {
  const ms = ['KRW-BTC', 'KRW-XRP', 'KRW-SOL', 'KRW-ETH'], calls = { markets: 0 };
  return { calls,
    markets: async () => { calls.markets++; return ms.map(m => ({ market: m, korean_name: m.slice(4), english_name: m.slice(4) })); },
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : 1000, signed_change_rate: 0.01, acc_trade_price_24h: 1e11, trade_timestamp: Date.now() })),
    candles: async (m, unit, n) => bars(n || 200, unit === 60 ? 60 : unit === 'day' ? 1440 : +unit || 15),
    orderbook: async mm => [].concat(mm).map(market => ({ market, orderbook_units: [{ ask_price: 1000.5, bid_price: 999.5, ask_size: 100, bid_size: 100 }] })),
    warnings: async () => [] };
}
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: true, breadth: false, btcGuard: false, capitalKRW: 1e6, dailyLossPct: 2, simGate: false, teamCheck: false, upbit: false, binance: false, meetGate: false, noAgain: false, chartScalp: 'off' }); // 📐 v195 예전 후보 고르기로 시험
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.waits = []; e.st.cash = 1e6; e.st.lastMeet = null;
  e.st.day = { ...e.st.day, trades: 0, realized: 0, aiKRW: 0, startEquity: 1e6, blocked: '' };
  e.ph = () => ({ phase: 'trade', minutesLeft: 200, end: 1260, kst: { date: e.st.day.date, min: 1000 } });
  e.api = fakeApi(); e.llm = { ready: true };
  return { e, said };
}
const live = (minAgo, market, o = {}) => ({ at: new Date(Date.now() - minAgo * 60e3).toISOString(), market, name: market.slice(4), pnl: -1000, pct: -1, stopPct0: 0.8, mode: 'live', why: 'stop', ...o });

test('🛡 엔진: 가상 손실은 실전 회의를 안 막음 · 연속 손실이 막으면 🚦 기록 + 1등 후보 유령 (15분에 한 번)', async () => {
  reset();
  const { e } = await engine();
  S.save('journal', [live(40, 'KRW-ADA', { mode: 'dry' }), live(20, 'KRW-DOT', { mode: 'dry' })]);
  assert.equal(e.block(e.ph()), '', '가상 손실 2번은 실전 회의를 안 막음');
  S.save('journal', [live(40, 'KRW-ADA'), live(20, 'KRW-DOT')]);
  assert.match(e.block(e.ph()), /손실 2번이라/);
  await e.cycle();
  assert.equal(e.busy, false);
  assert.deepEqual(S.load('outcomes', []).map(o => o.reason), ['protect']);
  assert.equal(S.load('protN', {}).live.streak, 1);
  const g = ghosts(PROT_GHOST);
  assert.equal(g.length, 1); assert.equal(g[0].type, 'streak'); assert.equal(g[0].kind, 'protect'); assert.equal(g[0].mode, 'live');
  assert.equal(g[0].market, 'KRW-BTC', '시세 1등 후보'); assert.ok(g[0].stopPct > 0 && g[0].targetPct > 0);
  assert.equal(e.api.calls.markets, 1);
  await e.cycle(true);
  assert.equal(S.load('outcomes', []).length, 2); assert.equal(S.load('protN', {}).live.streak, 2);
  assert.equal(e.api.calls.markets, 1, '15분 안엔 다시 훑지 않음'); assert.equal(ghosts(PROT_GHOST).length, 1);
  assert.match(J.OUTCOME_LABEL.protect[0], /보호 장치/);
});

test('🛡 엔진: 손실 코인은 회의 후보에서 빼고 코인마다 유령 · 풀린 규칙은 안 막고 알림', async () => {
  reset();
  const { e, said } = await engine();
  // 90분 밖(연속 손실 아님) · 120분 안(쿨다운) 손실 3개 = 후보 3개 전부
  e.cfg.candidates = 3; // 🔟 v175 기본 10 → 이 시험은 예전처럼 후보 3개
  S.save('journal', [live(110, 'KRW-BTC'), live(105, 'KRW-ETH'), live(100, 'KRW-XRP')]);
  assert.equal(e.block(e.ph()), '');
  await e.cycle();
  assert.equal(e.busy, false);
  const g = ghosts(PROT_GHOST);
  assert.deepEqual(g.map(x => x.market).sort(), ['KRW-BTC', 'KRW-ETH', 'KRW-XRP']); assert.ok(g.every(x => x.type === 'cool' && !x.off));
  assert.equal(S.load('protN', {}).live.cool, 3);
  assert.deepEqual(S.load('outcomes', []).map(o => o.reason), ['sim'], '회의 자체를 막은 건 아님 (후보가 다 빠져 SIM 관문에서 끝)');
  // 쿨다운 유령 30건이 비용 빼고 플러스 → 쿨다운만 풀림: 그 코인도 막지 않음 (연속 손실은 그대로)
  //  🔧 v176 검사: 10일에 걸친 유령 · 어제 한 번 통과 → 오늘 두 번째로 풂
  const now = Date.now(), kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  S.save(PROT_GHOST, Array.from({ length: 40 }, (_, i) => ghD('cool', 0.4 + (Math.floor(i / 4) % 3) * 0.05 + (i % 4) * 0.01, i, now - 3600e3)));
  S.save('protOff', { live: { cool: { off: false, up: 1, seen: kd(now - 86400e3) } } });
  assert.equal(e.block(e.ph(), 'KRW-XRP'), '');
  assert.match(said.join('\n'), /손실 코인 쿨다운: .*자동으로 풉니다/);
  assert.deepEqual(e.protNow('KRW-XRP').map(h => [h.rule, h.off]), [['cool', true]]);
  e.cfg.protectAuto = false;
  assert.match(e.block(e.ph(), 'KRW-XRP'), /다시 사지 않습니다/, '자동 풀기를 끄면 다시 막음');
});

test('🛡 엔진: 연속 손실과 며칠 낙폭이 같이 걸리면 규칙마다 유령 (한 번 훑은 1등 후보로)', async () => {
  reset();
  const { e } = await engine();
  S.save('journal', [live(40, 'KRW-ADA', { pnl: -25000 }), live(20, 'KRW-DOT', { pnl: -20000 })]);
  assert.deepEqual(e.protNow().map(h => h.rule), ['streak', 'dd']);
  await e.cycle();
  assert.deepEqual(ghosts(PROT_GHOST).map(g => [g.type, g.market]), [['streak', 'KRW-BTC'], ['dd', 'KRW-BTC']]);
  assert.equal(e.api.calls.markets, 1, '시세는 한 번만 훑음');
  assert.deepEqual(S.load('protN', {}).live, { streak: 1 }, '막은 횟수는 실제로 막은 규칙에');
});
