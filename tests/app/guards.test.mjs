// 📉 BTC 급락 필터 · 📏 미끄러짐 학습 · 🚪 매도 이유 성적 · 🎯 확신 보정 · 🧠 교훈 무게 · 🔌 빗썸 연결 점검
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../../app/js/journal.js';
import { save } from '../../app/js/store.js';
import { bithumbCheck } from '../../app/js/bcheck.js';

async function engine() {
  const { Engine, BTC_GUARD } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.upBlock = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  return { e, said, BTC_GUARD };
}

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('BTC 급락: 15분 -0.7% 이하면 새로 안 삼, 시작할 때 보유 손절선 당김, 회복하면 풀림', async () => {
  const { e, said } = await engine();
  const t0 = 1e12;
  e.st.positions = [{ id: 'p', market: 'KRW-A', name: 'A', scalp: true, stop: 980, entry: 1000 }];
  const push = (min, btc, a = 1000) => { (e.polls ||= []).push({ at: t0 + min * 60e3, acc: {}, px: { 'KRW-BTC': btc, 'KRW-A': a } }); e.btcWatch(t0 + min * 60e3); };
  push(0, 100000); push(5, 99900);
  assert.equal(e.btc15(t0 + 5 * 60e3), null); // 10분 안 쌓이면 모름
  push(12, 99500);
  assert.equal(e.btc15(t0 + 12 * 60e3), -0.5);
  const realNow = Date.now; Date.now = () => t0 + 12 * 60e3;
  try {
    assert.equal(e.block(e.ph(), 'KRW-Z'), '');
    push(14, 99200, 1000);
    Date.now = () => t0 + 14 * 60e3;
    assert.match(e.block(e.ph(), 'KRW-Z'), /BTC가 15분 사이 -0\.80% 급락/);
    assert.equal(e.st.positions[0].stop, 990); // 980 → (980+1000)/2
    assert.ok(said.some(([a, t]) => a === 'GUARD' && /손절선을 당겼어요: A 990원/.test(t)));
    push(15, 99150, 1000); // 계속 급락: 한 번만 당김
    assert.equal(e.st.positions[0].stop, 990);
    e.cfg.btcGuard = false;
    assert.equal(e.block(e.ph(), 'KRW-Z'), '');
    e.cfg.btcGuard = true;
    push(29, 99900); Date.now = () => t0 + 29 * 60e3;
    assert.equal(e.block(e.ph(), 'KRW-Z'), '');
    assert.ok(said.some(([, t]) => /급락이 멈췄습니다/.test(t)));
    e.cfg.style = 'swing'; push(31, 90000); Date.now = () => t0 + 31 * 60e3; // 스캘핑 아니면 필터 없음
    assert.equal(e.block(e.ph(), 'KRW-Z'), '');
  } finally { Date.now = realNow; }
});

test('예측 채점은 한 번에 하나만 (두 번 켜져도 알림 한 번)', async () => {
  const { e } = await engine();
  let calls = 0, logs = 0;
  const real = J.scorePredictions;
  e.api = { candles: async () => { calls++; await new Promise(r => setTimeout(r, 20)); return []; } };
  save('preds', [{ market: 'KRW-A', at: new Date(Date.now() - 5 * 3600e3).toISOString(), horizonH: 1, price: 100, verdict: 'UP', ret: null }]);
  e.log = () => logs++;
  await Promise.all([e.scoreNow(true), e.scoreNow(true)]);
  assert.equal(calls, 2); // 채점 한 번 = 5분봉 + (없으면) 1시간봉
  assert.ok(real);
  save('preds', []);
});

test('미끄러짐: 실전 체결 기록으로 코인별 → 전체 → 설정값, 설정보다 낮게 안 씀, 호가 차이와 두 번 안 셈', () => {
  save('slips', []);
  const live = { mode: 'live', slippagePct: 0.05, feePct: 0.04 };
  assert.equal(J.slipPct(live, 'KRW-A'), 0.05); // 기록 없으면 설정값
  assert.equal(J.roundTrip(live, 'KRW-A', 0.1), 0.28); // 0.08 + 0.1 + 호가 0.1
  assert.equal(J.slipPct({ ...live, mode: 'dry' }, 'KRW-A'), 0.05);
  assert.equal(J.recordSlip('KRW-A', 'buy', 1000, 1003), 0.3);
  assert.equal(J.recordSlip('KRW-A', 'sell', 1000, 998, Date.now(), 'target'), 0.2);
  J.recordSlip('KRW-A', 'sell', 1000, 990, Date.now(), 'stop'); J.recordSlip('KRW-A', 'sell', 1000, 990); // 손절·옛 기록은 학습에서 뺌
  for (let i = 0; i < 3; i++) J.recordSlip('KRW-A', 'buy', 1000, 999); // 유리한 체결 → 0으로
  assert.equal(J.slipPct(live, 'KRW-A'), 0.1); // (0.3+0.2+0+0+0)/5
  assert.equal(J.slipPct(live, 'KRW-B'), 0.1); // 이 코인 기록 없으면 전체 평균
  assert.equal(J.roundTrip(live, 'KRW-A', 0.1), 0.28); // 배운 값 0.1×2 와 호가 0.1 중 큰 쪽만 (더하지 않음)
  assert.equal(J.roundTrip(live, 'KRW-A', 0.3), 0.38);
  assert.equal(J.roundTrip({ ...live, mode: 'dry' }, 'KRW-A', 0.1), 0.28);
  for (let i = 0; i < 5; i++) J.recordSlip('KRW-C', 'buy', 1000, 1000.1);
  assert.equal(J.slipPct(live, 'KRW-C'), 0.05); // 0.01% 지만 설정 0.05% 아래로는 안 씀
  assert.equal(J.slipPct({ ...live, slipLearn: false }, 'KRW-A'), 0.05);
  const st = J.slipStats();
  assert.equal(st.all.n, 12); assert.equal(st.sell.n, 3); assert.equal(st.coins[0].m, 'KRW-A');
  save('slips', []);
});

test('매도 이유별 성적 · 확신 기준 보정', () => {
  const tr = (why, pct, conf, mode = 'live') => ({ why, pct, pnl: pct * 1000, conf, mode, holdMin: 20 });
  save('journal', [tr('scalptime', -0.2, 70), tr('scalptime', -0.4, 70), tr('target', 1, 80), tr('stop', -1, 60, 'dry')]);
  const ex = J.exitStats('live');
  assert.deepEqual(ex.map(x => [x.why, x.n, x.win, x.avg]), [['scalptime', 2, 0, -0.3], ['target', 1, 100, 1]]);
  const cfg = { mode: 'live', minConfidence: 65 };
  assert.equal(J.confCalib(cfg).need, 65); assert.match(J.confCalib(cfg).why, /거래 3\/30건/);
  // 기준 바로 위(65~74) 거래가 손해 → +5, 그 위도 손해 → +10
  save('journal', [...Array(20)].map(() => tr('stop', -0.3, 68)).concat([...Array(10)].map(() => tr('target', 0.5, 80))));
  assert.equal(J.confCalib(cfg).need, 70);
  save('journal', [...Array(20)].map(() => tr('stop', -0.3, 68)).concat([...Array(10)].map(() => tr('stop', -0.2, 80))));
  assert.equal(J.confCalib(cfg).need, 75);
  // 맛보기(기준 아래)가 이익이고 기준 위도 이익 → -5, 하한 55
  save('journal', [...Array(15)].map(() => tr('target', 0.4, 58)).concat([...Array(15)].map(() => tr('target', 0.3, 68))));
  assert.equal(J.confCalib(cfg).need, 60);
  assert.equal(J.confCalib({ ...cfg, minConfidence: 55 }).need, 55);
  assert.equal(J.confCalib({ ...cfg, confCalib: false }).need, 65);
  save('journal', []);
});

test('교훈 무게: 비슷한 교훈 3번부터 반복 확인, 시장 분위기 태그만 같으면 비슷한 걸로 안 침', () => {
  const L = (text, tags, outcome = '손실', market = 'KRW-A') => ({ date: 'd', market, outcome, text, tags });
  save('lessons', [L('1', ['fake_breakout', 'risk_off']), L('2', ['fake_breakout']), L('3', ['risk_off']), L('4', ['fake_breakout', 'thin']), L('5', ['risk_off'], '수익'),
    { date: 'd', market: 'KRW-A', outcome: '손실', text: 'a1', agent: 'TARO', tags: [] }]);
  const all = J.lessons().filter(l => !l.agent);
  assert.equal(J.lessonSupport(all[0], all), 3);
  assert.equal(J.lessonSupport(all[2], all), 1);
  const r = J.recall('KRW-A', ['risk_off']);
  assert.equal(r.length, 3); assert.ok(r[0].support >= 3);
  assert.equal(J.agentLessons('TARO')[0].support, 1);
  save('lessons', []);
});

test('빗썸 연결 점검: 다 되면 ✓, to 무시·체결 실패는 무엇이 빠지는지 알려 줌', async () => {
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const bars = end => [...Array(200)].map((_, i) => ({ candle_date_time_kst: kst(end - i * 300e3), opening_price: 1, high_price: 1, low_price: 1, trade_price: 1, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 }));
  const now = Date.parse('2026-12-18T08:00:00Z');
  const ok = {
    ticker: async () => [{ trade_price: 100000000 }],
    candles: async (m, u, c, to) => bars(to ? Date.parse(to) - 300e3 : now),
    ticks: async () => [{ trade_price: 1, trade_volume: 2, timestamp: now, ask_bid: 'BID' }, { trade_price: 1, trade_volume: 2, timestamp: now, ask_bid: 'ASK' }],
    orderbook: async () => [{ orderbook_units: [{ ask_price: 101, bid_price: 100 }] }],
    accounts: async () => [{ currency: 'KRW', balance: '12345' }],
  };
  const r = await bithumbCheck(ok, { hasKeys: true });
  assert.equal(r.ok, true, r.text);
  assert.match(r.text, /✓ 과거 5분봉 \(to\): 더 옛날 봉 200개/);
  assert.match(r.text, /✓ 최근 체결: 2건 \(시장가 매수 50%\)/);
  assert.match(r.text, /원화 12,345원/);
  const bad = await bithumbCheck({ ...ok, candles: async () => bars(now), ticks: async () => { throw new Error('HTTP 404'); } });
  assert.equal(bad.bad, 2);
  assert.match(bad.text, /✗ 과거 5분봉 \(to\): 더 옛날 봉이 0개만 옴.*약 16시간치/);
  assert.match(bad.text, /✗ 최근 체결: HTTP 404 → 하준/);
  assert.match(bad.text, /잔고: 빗썸 키가 없어 건너뜀/);
});

test('도현 판정 채점: 회피한 코인이 후보 평균보다 더 오르면 반대가 과함', () => {
  const P = (src, verdict, ret) => ({ src, verdict, ret, market: 'KRW-A', at: '', horizonH: 1 });
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  save('preds', [...Array(10)].map(() => P('ZEN', 'AVOID', 0.5)).concat([P('ZEN', 'BUY', 1), P('ZEN', 'HOLD', 0)], [...Array(20)].map(() => P('TEAM', 'HOLD', 0.1))));
  let c = J.zenCard(cfg);
  assert.equal(c.AVOID.n, 10); assert.equal(c.AVOID.avg, 0.5); assert.equal(c.AVOID.up, 100); assert.equal(c.noBuy, 92);
  assert.match(c.verdict, /반대가 과합니다/);
  save('preds', [...Array(10)].map(() => P('ZEN', 'AVOID', -0.5)).concat([...Array(20)].map(() => P('TEAM', 'HOLD', 0.1))));
  assert.match(J.zenCard(cfg).verdict, /✓ 회피한 코인이 후보 평균보다 덜/);
  save('preds', [P('ZEN', 'AVOID', 1)]);
  assert.match(J.zenCard(cfg).verdict, /10건부터/);
  save('preds', [{ ...P('ZEN', 'BUY', 0.5), forced: 'HOLD' }, { ...P('ZEN', 'BUY', -0.1), forced: 'AVOID' }, P('ZEN', 'BUY', 1)]);
  c = J.zenCard(cfg);
  assert.equal(c.forced.n, 2); assert.equal(c.forced.avg, 0.2); assert.equal(c.forced.up, 50);
  save('preds', []);
});

test('⭐ 점수대별 채점: 높은 점수가 실제로 낫지 않으면 가산점 자동 꺼짐', () => {
  const P = (total, ret) => ({ src: 'TEAM', verdict: 'BUY', total, need: 2, ret, market: 'KRW-A', at: '', horizonH: 1 });
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  save('preds', [...Array(15)].map(() => P(4, 0.6)).concat([...Array(15)].map(() => P(2.5, 0.1)), [P(1, -0.2), { src: 'TEAM', verdict: 'HOLD', ret: 1 }]));
  let b = J.scoreBands(cfg);
  assert.deepEqual([b.weak.n, b.pass.n, b.strong.n], [1, 15, 15]); // 점수 없는 옛 기록은 제외
  assert.equal(b.off, false); assert.match(b.why, /✓/); assert.equal(J.strongOn(cfg), true);
  save('preds', [...Array(15)].map(() => P(4, 0.05)).concat([...Array(15)].map(() => P(2.5, 0.1))));
  b = J.scoreBands(cfg);
  assert.equal(b.off, true); assert.match(b.why, /자동 꺼짐/); assert.equal(J.strongOn(cfg), false);
  save('preds', [...Array(5)].map(() => P(4, -1)));
  assert.equal(J.strongOn(cfg), true); // 15건 전엔 유지
  assert.equal(J.strongOn({ ...cfg, strongBonus: false }), false);
  // 🎯 점수를 믿을 만한가: 기준 위(통과+⭐) vs 미달 + 상관
  save('preds', [...Array(20)].map(() => P(1, -0.3)).concat([...Array(10)].map(() => P(2.5, 0.3)), [...Array(10)].map(() => P(4, 0.8))));
  b = J.scoreBands(cfg);
  assert.equal(b.above.n, 20); assert.equal(b.trust, 'good'); assert.equal(b.gap, 0.85); assert.ok(b.r > 0.8);
  save('preds', [...Array(20)].map(() => P(1, 0.2)).concat([...Array(20)].map(() => P(3, 0.2))));
  assert.equal(J.scoreBands(cfg).trust, 'flat');
  save('preds', [...Array(20)].map(() => P(1, 0.5)).concat([...Array(20)].map(() => P(3, 0.1))));
  assert.equal(J.scoreBands(cfg).trust, 'bad');
  save('preds', [P(1, 0.5)]); assert.equal(J.scoreBands(cfg).trust, 'few');
  save('preds', []);
});

test('화면 글: AI가 쓴 **굵게** 별표는 걷어 냄', async () => {
  const { koNames } = await import('../../app/js/names.js');
  assert.equal(koNames('BULL입니다. **지금 사자는 쪽**입니다. 2**3'), '강혁입니다. 지금 사자는 쪽입니다. 2**3');
});

test('🚩 선발대: 조건이 맞으면 1/4 먼저 → 매수면 나머지를 채워 한 포지션 / 회피면 회수 / 조건 안 맞으면 안 삼', async () => {
  const { e, said } = await engine();
  const { SCOUT } = await import('../../app/js/engine.js');
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 2, maxTradesPerDay: 4, scout: true, btcGuard: false });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0;
  let px = 1000;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px })) };
  const pick = (tape) => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000 }, seenAt: Date.now(), tape, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} });
  // 체결이 약하면 안 삼
  assert.equal(await e.scout(pick({ buyPct: 60, paceX: 2 }), 4, 2), null);
  assert.equal(e.st.positions.length, 0);
  // 이미 1% 넘게 올랐으면 안 삼
  px = 1015;
  assert.equal(await e.scout(pick({ buyPct: 91, paceX: 2.2 }), 4, 2), null);
  px = 1000;
  const s = await e.scout(pick({ buyPct: 91, paceX: 2.2 }), 4, 2);
  assert.ok(s && s.krw > 5000);
  const pos = e.st.positions[0];
  assert.equal(pos.scout, true); assert.equal(e.st.day.trades, 1);
  assert.ok(said.some(([a, t]) => a === 'BLITZ' && /🚩 선발대! 에이 점수 4점\(기준 2\)/.test(t)));
  assert.equal(await e.scout(pick({ buyPct: 91, paceX: 2.2 }), 4, 2), null); // 회의 한 번에 한 번
  // 매수 결론 → 나머지를 채워 한 포지션, 매수 횟수는 그대로 1
  const scoutCost = pos.cost;
  const res = { market: 'KRW-A', name: '에이', decision: 'BUY', regime: 'risk_on', pick: { ...pick({}), sim: { ...pick({}).sim, weather: null } },
    plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] },
    debate: [], analysts: {} };
  await e.settleScout([res], res);
  assert.equal(e.st.positions[0].scout, true);
  const tag = await e.propose(res);
  assert.equal(tag, 'buy');
  assert.equal(e.st.positions.length, 1);
  const p2 = e.st.positions[0];
  assert.equal(p2.scout, false); assert.ok(p2.cost > scoutCost * 1.9); assert.equal(e.st.day.trades, 1);
  assert.ok(said.some(([, t]) => /선발대에 이어/.test(t)));
  // 다음 회의: 선발대 → 회피면 바로 회수
  e.st.positions = []; e.scoutId = null;
  await e.scout(pick({ buyPct: 80, paceX: 1.6 }), 4, 2);
  const closed = [];
  e.close = async (p, why) => { closed.push(why); e.st.positions = e.st.positions.filter(x => x !== p); };
  await e.settleScout([{ market: 'KRW-A', decision: 'AVOID', zen: { verdict: 'AVOID' } }], { market: 'KRW-B', decision: 'HOLD' });
  assert.deepEqual(closed, ['scoutavoid']);
  // 관망이면 1/4만 그대로 지켜봄
  e.scoutId = null;
  await e.scout(pick({ buyPct: 80, paceX: 1.6 }), 4, 2);
  await e.settleScout([{ market: 'KRW-A', decision: 'HOLD', zen: { verdict: 'HOLD' } }], { market: 'KRW-A', decision: 'HOLD' });
  e.keepScout();
  assert.equal(e.st.positions.at(-1).scout, false);
  assert.ok(said.some(([, t]) => /선발대만/.test(t)));
  // 🧑‍⚖️ v191 도현 빼기 회의: 승우 관망이 타이밍 말고 다른 위험이면 회피처럼 회수 · 타이밍 위험만이면 그대로
  closed.length = 0; e.scoutId = null; e.st.positions = [];
  await e.scout(pick({ buyPct: 80, paceX: 1.6 }), 4, 2);
  await e.settleScout([{ market: 'KRW-A', decision: 'HOLD', zo: { ia: 'B' }, zen: { verdict: 'BUY', zo: 1 }, ace: { decision: 'HOLD', risk_codes: ['chasing_top'] } }], { market: 'KRW-B', decision: 'HOLD' });
  assert.deepEqual(closed, []);
  e.scoutId = e.st.positions.at(-1).id;
  await e.settleScout([{ market: 'KRW-A', decision: 'HOLD', zo: { ia: 'B' }, zen: { verdict: 'BUY', zo: 1 }, ace: { decision: 'HOLD', risk_codes: ['sell_pressure'] } }], { market: 'KRW-B', decision: 'HOLD' });
  assert.deepEqual(closed, ['scoutavoid']);
  assert.ok(said.some(([, t]) => /승우가 .* 위험으로 관망해서 선발대를 바로 회수/.test(t)));
  // 직접 주문 모드·끔이면 안 삼
  e.scoutId = null; e.st.positions = []; e.cfg.scout = false;
  assert.equal(await e.scout(pick({ buyPct: 91, paceX: 3 }), 4, 2), null);
  assert.ok(SCOUT.size === 0.25);
});

test('경계선: 기준+0.5 안쪽만 토론 한 판 더', async () => {
  const { CLOSE_MARGIN } = await import('../../app/js/agents.js');
  assert.equal(CLOSE_MARGIN, 0.5);
});

test('💬 콘솔 짧게: 짧은 말은 그대로, 긴 말은 첫 문장(근거 ID 빼고, 소수점에선 안 끊음)', async () => {
  const { shortLine } = await import('../../app/js/names.js');
  assert.equal(shortLine('짧은 말입니다.'), null);
  assert.equal(shortLine('비트코인 -2.35%라 위축돼 있습니다 [V85][V86]. 그래서 추격 매수는 피하고 짧은 확인 뒤 접근하는 게 안전하다고 보고 점수는 보수적으로 줬습니다.'), '비트코인 -2.35%라 위축돼 있습니다.');
  assert.ok(shortLine('가'.repeat(200)).endsWith('…'));
  assert.ok(shortLine('가'.repeat(200)).length <= 70);
});

test('🚫 찔끔 매수 방지: 줄이는 배수가 겹쳐도 평소의 50% 밑으로 안 내려감, 0이면 끔', async () => {
  const { sizePlan } = await import('../../app/js/risk.js');
  const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 0.7, maxPositionPct: 30, minSizePct: 50 };
  const base = { price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: 100 }, atrPct: 0.5, cfg, equity: 1e6, cash: 1e6, scalp: true };
  const full = sizePlan(base).krw;
  const tiny = sizePlan({ ...base, plan: { ...base.plan, size_pct: 50 }, guardMult: 0.25 * 0.5 });
  assert.equal(tiny.krw, Math.floor(full * 0.5)); assert.equal(tiny.raisedFrom, 0.06); assert.equal(tiny.sizeK, 0.5);
  assert.equal(sizePlan({ ...base, guardMult: 0.8 }).raisedFrom, undefined);
  assert.equal(sizePlan({ ...base, guardMult: 0 }).krw, 0);                       // 0이면 그대로 안 삼
  assert.ok(sizePlan({ ...base, cfg: { ...cfg, minSizePct: 0 }, guardMult: 0.1 }).krw < full * 0.2);
});

test('🚀 태오 ×1.2: 크기는 1.2배까지만 (그 위는 잘림), 현금보다 많이는 안 삼', async () => {
  const { sizePlan } = await import('../../app/js/risk.js');
  const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 0.7, maxPositionPct: 30, minSizePct: 50 };
  const base = { price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: 100 }, atrPct: 0.5, cfg, equity: 1e6, cash: 1e6, scalp: true };
  const full = sizePlan(base).krw;
  assert.ok(Math.abs(sizePlan({ ...base, guardMult: 1.2 }).krw - full * 1.2) <= 1);
  assert.ok(Math.abs(sizePlan({ ...base, guardMult: 2 }).krw - full * 1.2) <= 1);
  assert.equal(sizePlan({ ...base, guardMult: 1.2, cash: 50000 }).krw, Math.floor(50000 * 0.995));
});

test('🧭 매수 유형별 성적: 최근 15번 평균 마이너스면 3일 쉼 → 지나면 다시 켜고 새로 채점 · 정기 회의는 안 끔', () => {
  const T = (via, pct, at, extra = {}) => ({ at: new Date(at).toISOString(), market: 'KRW-A', name: 'A', mode: 'live', via, pct, pnl: pct * 1000, ...extra });
  const t0 = Date.parse('2026-12-10T00:00:00Z'), cfg = { mode: 'live' };
  save('entryOff', {});
  save('journal', [...Array(14)].map((_, i) => T('breakout', -0.3, t0 + i * 6e4)).concat([...Array(20)].map((_, i) => T('meet', -0.5, t0 + i * 6e4, { probe: i < 16 }))));
  assert.equal(J.entryOff(cfg, 'breakout', t0 + 3600e3), null);                    // 14번: 아직 판단 안 함
  assert.equal(J.entryOff(cfg, 'meet', t0 + 3600e3), null);                        // 정기 회의는 안 끔
  const p = J.entryOff(cfg, 'probe', t0 + 3600e3);
  assert.ok(p && p.until === t0 + 3600e3 + J.ENTRY.offDays * 86400e3 /* 🚀④ 3일 → 1일 */ && /최근 16번 평균 -0.5%/.test(p.why));
  save('journal', J.trades().concat([T('breakout', -0.3, t0 + 20 * 6e4)]));
  const b = J.entryOff(cfg, 'breakout', t0 + 3600e3);
  assert.ok(b);
  assert.equal(J.entryOff({ ...cfg, entryAuto: false }, 'breakout', t0 + 3600e3), null);
  const rows = J.entryStats('live', t0 + 3600e3);
  const br = rows.find(r => r.k === 'breakout');
  assert.equal(br.n, 15); assert.ok(br.offUntil); assert.equal(br.label, '박스 돌파 회의');
  assert.equal(rows.find(r => r.k === 'meet').auto, false);
  // 3일 뒤: 다시 켜지고, 예전 기록은 새 채점에서 빠짐
  const later = t0 + 3600e3 + J.ENTRY.offDays * 86400e3 + 1;
  assert.equal(J.entryOff(cfg, 'breakout', later), null);
  assert.equal(J.entryStats('live', later).find(r => r.k === 'breakout').judgedN, 0);
  save('journal', []); save('entryOff', {});
});

test('🧭 꺼진 유형은 앞당긴 회의를 안 열고(AI 0원), 산 거래에는 유형이 남음', async () => {
  const { e, said } = await engine();
  e.cfg.mode = 'live';
  save('entryOff', { upbit: { until: Date.now() + 86400e3, why: '최근 15번 평균 -0.4%' } });
  let cycles = 0; e.cycle = async () => { cycles++; };
  await e.earlyMeet({ kind: 'upbit', focus: [], who: 'DIANA', text: '📈 선행' });
  assert.equal(cycles, 0);
  assert.ok(said.some(([a, t]) => a === 'SIM' && /업비트 선행 신호가 왔지만.*쉬는 중/.test(t)));
  await e.earlyMeet({ kind: 'breakout', focus: [], who: 'SIM', text: '⚡ 돌파' });
  assert.equal(cycles, 1); assert.equal(e.meetKind, 'breakout');
  save('entryOff', {});
});

test('➕ 가진 코인 추가 매수 · ⏱ 타이밍 맛보기', async () => {
  const { e, said } = await engine();
  const { timingOnly } = await import('../../app/js/engine.js');
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 2, maxTradesPerDay: 6, scout: true, btcGuard: false, maxPositionPct: 30 });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0; e.st.positions = []; e.scoutId = null;
  let px = 1000;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px })) };
  const pick = { market: 'KRW-A', name: '에이', ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 90, paceX: 2 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} };
  const res = (extra = {}) => ({ market: 'KRW-A', name: '에이', decision: 'BUY', regime: 'risk_on', pick, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...extra });
  // 선발대가 이미 계획 크기만큼이어도 회의가 BUY 면 계획의 절반을 더
  await e.scout(pick, 4, 2);
  const pos = e.st.positions[0]; pos.cost = 1e6; pos.qty = 1000; // 계획보다 크게 만들어 둠
  e.cfg.maxPositionPct = 300;
  assert.equal(await e.propose(res()), 'buy');
  assert.equal(e.st.positions.length, 1); assert.ok(e.st.positions[0].cost > 1e6); assert.equal(e.st.day.trades, 1, '선발대 채우기는 1회');
  // 원래 들고 있던 코인: 회의가 BUY 면 추가 (매수 횟수 +1), 손실 중이면 물타기 안 함
  e.st.positions[0].scout = false; e.st.positions[0].stop = 999; // 손절선을 올려 둔 상태
  px = 1003; pick.ticker.price = 1003;
  const before = e.st.positions[0].cost;
  assert.equal(await e.propose(res()), 'buy');
  assert.ok(e.st.positions[0].cost > before); assert.equal(e.st.day.trades, 2);
  assert.ok(e.st.positions[0].stop >= 999 - 1e-9 || e.st.positions[0].stop >= e.st.positions[0].entry * 0.99, '올려 둔 손절선 유지');
  assert.ok(said.some(([, t]) => /➕ 에이 가진 코인에/.test(t)));
  px = 980; pick.ticker.price = 980;
  assert.equal(await e.propose(res()), 'block');
  assert.ok(said.some(([, t]) => /물타기는 하지 않습니다/.test(t)));
  // 한 코인 한도에 닿으면 더 안 삼
  px = 1003; pick.ticker.price = 1003; e.cfg.maxPositionPct = 30; e.st.cash = 1e6; // 이미 100만 원 넘게 들고 있음 → 한도(약 60만 원) 초과
  assert.equal(await e.propose(res()), 'buy');
  assert.ok(said.some(([, t]) => /한 코인 한도/.test(t)));
  // 가진 코인엔 선발대 안 보냄
  e.scoutId = null; e.cfg.maxPositionPct = 30;
  assert.equal(await e.scout(pick, 4, 2), null);
  assert.ok(said.some(([, t]) => /이미 들고 있어 선발대는 안 보냅니다/.test(t)));
  // ⏱ 타이밍 판정: 압도적 + 저항·꼭대기만 → 맛보기 / 다른 위험이 섞이면 아님
  assert.equal(timingOnly({ strong: true, decision: 'HOLD', reason: 'zen', zen: { verdict: 'HOLD', risk_codes: ['resistance'] } }), true);
  assert.equal(timingOnly({ strong: true, decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', risk_codes: ['chasing_top'] } }), true);
  assert.equal(timingOnly({ strong: true, decision: 'HOLD', reason: 'zen', zen: { verdict: 'HOLD', risk_codes: ['resistance', 'sell_pressure'] } }), false);
  assert.equal(timingOnly({ strong: false, decision: 'HOLD', reason: 'zen', zen: { verdict: 'HOLD', risk_codes: ['resistance'] } }), false);
  assert.equal(timingOnly({ strong: true, decision: 'AVOID', reason: 'zen', zen: { verdict: 'AVOID', risk_codes: ['chasing_top'] } }), false);
  e.st.positions = [];
  const pickB = { ...pick, market: 'KRW-B', name: '비' };
  const tag = await e.timingProbe({ market: 'KRW-B', name: '비', pick: pickB, regime: 'neutral', reason: 'zen', strong: true, decision: 'HOLD', zen: { verdict: 'HOLD', risk_codes: ['resistance'] }, wait: { kind: 'breakout', entry: 1004 }, debate: [], analysts: {} });
  assert.equal(tag, 'timing');
  const pb = e.st.positions.find(p => p.market === 'KRW-B');
  assert.ok(pb && pb.probe); assert.equal(pb.via, 'timing');
  assert.equal(pb.noCal, true); // v154: 확신은 코드가 채운 기준값 → 확신 보정에서 뺌
  assert.ok(said.some(([a, t]) => a === 'BLITZ' && /타이밍\(바로 위 저항·매도벽\)뿐/.test(t) && /1,004원을 넘으면 나머지/.test(t)));
});

test('⭐ 2등 추가 매수: 70% 크기, 자리·손실 여유 없으면 건너뜀', async () => {
  const { e, said } = await engine();
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 3, maxTradesPerDay: 6, scout: false, btcGuard: false, maxPositionPct: 30, extraBuy: true });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0; e.st.positions = [];
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000 })) };
  const pick = m => ({ market: m, name: m, ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 60, paceX: 1 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} });
  const res = (m, extra = {}) => ({ market: m, name: m, decision: 'BUY', regime: 'risk_on', pick: pick(m), plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...extra });
  assert.equal(e.extraOk(), true);
  assert.equal(await e.propose(res('KRW-A')), 'buy');
  const full = e.st.positions[0].cost;
  await e.proposeExtra(res('KRW-B', { extra: true, sizeX: 0.7 }), {});
  assert.equal(e.st.positions.length, 2);
  const ratio = e.st.positions[1].cost / full;
  assert.ok(ratio > 0.6 && ratio < 0.8, `70% 근처: ${ratio}`);
  assert.ok(said.some(([, t]) => /⭐ KRW-B도 심사를 통과/.test(t)));
  // 자리 1개 남음 → 회의 중엔(1등 몫 1) 추가 심사 안 됨
  assert.equal(e.extraOk(), false);
  // 손실 여유가 1회 위험 금액보다 적으면 안 됨
  e.st.positions = []; e.st.day.realized = -1e6 * e.cfg.dailyLossPct / 100 + 100;
  assert.equal(e.extraOk(), false);
  e.st.day.realized = 0;
  // 🚩 1등을 선발대가 이미 샀으면 자리·횟수를 두 번 세지 않음 (보유 1 = 1등 선발대 → 2등까지 2자리)
  Object.assign(e.cfg, { maxOpen: 2, maxTradesPerDay: 2 });
  e.st.positions = [{ market: 'KRW-A', scout: true, qty: 1, entry: 1000, cost: 1000 }]; e.st.day.trades = 1;
  assert.equal(e.extraWhy('KRW-A'), '');
  assert.match(e.extraWhy('KRW-Z'), /동시 보유 한도/);                     // 1등이 아직 안 산 다른 코인이면 자리 2개 필요
  // ➕ 가진 코인 추가 매수: 자리는 안 늘지만 거래 1회
  e.st.positions[0].scout = false;
  assert.match(e.extraWhy('KRW-A'), /오늘 매수 한도\(2회, 지금 1회\)/);
  e.cfg.maxTradesPerDay = 6; e.st.positions = []; e.st.day.trades = 0;
  e.cfg.extraBuy = false;
  assert.equal(e.extraOk(), false);
});

test('💳 API 충전금 부족: 알림 한 번 · 30분 쉼 · 지금 분석은 바로 · AI 되면 풀림', async () => {
  const { e, said } = await engine();
  const { CREDIT } = await import('../../app/js/engine.js');
  const { isCreditErr } = await import('../../app/js/llm.js');
  assert.ok(isCreditErr(new Error('400 Your credit balance is too low to access the Anthropic API.')));
  assert.ok(!isCreditErr(new Error('429 rate limit')));
  delete e.st.credit;
  e.creditOut(); e.creditOut();
  assert.equal(said.filter(([, t]) => /💳 Anthropic API 충전금/.test(t)).length, 1, '알림은 한 번만');
  assert.equal(e.creditWait(), true);
  assert.equal(e.creditWait(Date.now() + CREDIT.retryMin * 60e3 + 1), false, '30분 뒤 다시 시도');
  assert.equal(e.sellMeetOn(), false);
  e.creditBack();
  assert.equal(e.st.credit, undefined);
  assert.ok(said.some(([, t]) => /충전 확인/.test(t)));
});

test('🧭 다시 켜기: 쉬는 유형을 바로 켜고 지금부터 새로 채점', async () => {
  const J = await import('../../app/js/journal.js');
  const { save, load } = await import('../../app/js/store.js');
  save('entryOff', { upbit: { until: Date.now() + 86400e3, why: '최근 15번 평균 -0.4%' } });
  assert.ok(J.entryOff({ mode: 'live' }, 'upbit'));
  J.entryOn('upbit');
  assert.equal(J.entryOff({ mode: 'live' }, 'upbit'), null);
  assert.ok(load('entryOff', {}).upbit.reset > 0);
});

test('⭐ 추가 매수는 1등의 눌림 대기 주문을 덮어쓰지 않음 · 1등 회의 결과는 한 번만 셈', async () => {
  const { e, said } = await engine();
  const { load } = await import('../../app/js/store.js');
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 3, maxTradesPerDay: 6, scout: false, btcGuard: false, maxPositionPct: 30, extraBuy: true, confirmEntry: false });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0; e.st.positions = [];
  let px = 1000;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px })) };
  const pick = m => ({ market: m, name: m, ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 60, paceX: 1 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} });
  const res = (m, extra = {}) => ({ market: m, name: m, decision: 'BUY', regime: 'risk_on', pick: pick(m), plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...extra });
  save('autRules', { active: ['dip02'] }); // 🔬 부검 규칙 '0.2% 아래에서 사기' 적용 중
  try {
    assert.equal(await e.propose(res('KRW-A')), 'buy');
    const pend = e.st.pending, meet = { regime: 'risk_on', picks: [] };
    assert.ok(pend?.dip && pend.market === 'KRW-A'); assert.equal(e.st.positions.length, 0);
    pend.meet = meet; // cycle 이 1등 대기 때 하는 일 (지금 'buy'로 안 세고 결과 나올 때 셈)
    const n0 = load('outcomes', []).length;
    await e.proposeExtra(res('KRW-B', { extra: true, sizeX: 0.7 }), meet);
    assert.equal(e.st.pending, pend, '1등 대기 주문 그대로'); assert.equal(e.st.positions.length, 0);
    // ⏳⭐ v228.236 (대표님: "대기중이어도 매수해") 건너뛰지 않고 따로 기다림 (waitbuy.js) · 여기선 1등만 이어서 봄
    assert.ok(said.some(([a, t]) => a === 'GUARD' && /KRW-A은 계속 기다리고, KRW-B은 따로 삽니다/.test(t)));
    assert.deepEqual(e.st.wq.map(q => q.market), ['KRW-B']); e.st.wq = [];
    assert.equal(await e.propose(res('KRW-B', { extra: true, sizeX: 0.7 })), 'busy', 'propose 도 추가 매수만 막음');
    assert.equal(e.st.pending, pend);
    assert.equal(load('outcomes', []).length, n0, '기다리는 추가 매수는 아직 매수로 안 셈');
    // 1등 눌림 가격 도달 → 삼 → 'buy' 한 번 (회의 정보와 함께)
    px = 997; assert.equal(await e.checkDip(), 'buy');
    assert.equal(e.st.positions.length, 1); assert.equal(e.st.positions[0].market, 'KRW-A'); assert.equal(e.st.pending, null);
    const os = load('outcomes', []).slice(n0);
    assert.deepEqual(os.map(o => o.reason), ['buy']); assert.deepEqual(os[0].meet, meet);
    // 눌림 가격이 안 오고 5분 지남 → 'autdip' 한 번만 (예전엔 'buy' + 'autdip' 두 번)
    px = 1000; e.st.positions = [];
    assert.equal(await e.propose(res('KRW-C')), 'buy');
    e.st.pending.meet = meet; e.st.pending.dip.until = Date.now() - 1;
    assert.equal(await e.checkDip(), 'cancel');
    const os2 = load('outcomes', []).slice(n0 + 1);
    assert.deepEqual(os2.map(o => o.reason), ['autdip']); assert.deepEqual(os2[0].meet, meet);
    // 대기 없이 바로 산 1등 뒤엔 추가 매수가 그대로 됨
    save('autRules', { active: [] });
    assert.equal(await e.propose(res('KRW-D')), 'buy'); assert.equal(e.st.pending, null);
    await e.proposeExtra(res('KRW-E', { extra: true, sizeX: 0.7 }), meet);
    assert.ok(e.st.positions.some(p => p.market === 'KRW-E'));
  } finally { save('autRules', { active: [] }); }
});

test('🧭👻 유형 끄기: 확실히 마이너스(t < −1.5)일 때만 끔 · 쉬는 동안 막힌 매수(유령)로 다시 켜거나 더 쉼', async () => {
  const { ghosts, addGhost } = await import('../../app/js/autopsy.js');
  const T = (via, pct, at) => ({ at: new Date(at).toISOString(), market: 'KRW-A', name: 'A', mode: 'live', via, pct, pnl: pct * 1000 });
  const t0 = Date.parse('2026-12-10T00:00:00Z'), cfg = { mode: 'live' }, now = t0 + 3600e3;
  save('entryOff', {}); save('autGhost', []);
  // 평균은 마이너스지만 흔들림이 커서 우연일 수 있음 → 유지
  save('journal', [...Array(16)].map((_, i) => T('breakout', i % 2 ? 1.0 : -1.1, t0 + i * 6e4)));
  assert.equal(J.entryOff(cfg, 'breakout', now), null);
  assert.ok(J.tOf([1, -1.1]) > -1.5 && J.tOf([-0.3, -0.3]) === -Infinity && J.tOf([]) === 0);
  // 확실히 마이너스 → 끔 + 이번 매수는 유령으로 남김
  save('journal', [...Array(16)].map((_, i) => T('breakout', i % 2 ? -0.2 : -0.4, t0 + i * 6e4)));
  const g = m => ({ market: m, price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live' });
  const off = J.entryOff(cfg, 'breakout', now, () => g('KRW-Z'));
  assert.ok(off && off.until === now + J.ENTRY.offDays * 86400e3 /* 🚀④ */);
  assert.deepEqual(ghosts().map(x => [x.kind, x.type, x.market]), [['entry', 'breakout', 'KRW-Z']]);
  assert.ok(J.entryOff({ mode: 'hand' }, 'breakout', now + 60e3, () => g('KRW-H')) && ghosts().length === 1, '직접 주문 모드는 유령 안 남김');
  // 유령이 8건 미만이면 판단 안 함 (쉬는 중)
  const put = (pcts, from) => save('autGhost', ghosts().concat(pcts.map((p, i) => ({ kind: 'entry', type: 'breakout', market: `KRW-${from + i}`, mode: 'live', at: now + (from + i) * 60e3, price: 100, stopPct: 0.8, targetPct: 1.6, sim: p, pct: p }))));
  put([0.3, 0.2, 0.4], 1);
  assert.ok(J.entryOff(cfg, 'breakout', now + 12 * 3600e3));
  // 유령이 충분하고 샀어도 괜찮았음(t > −0.5) → 3일 전이라도 다시 켜고 새로 채점
  put([0.1, -0.2, 0.5, 0.0, 0.2], 10);
  assert.equal(J.entryOff(cfg, 'breakout', now + 12 * 3600e3), null);
  assert.equal(J.entryStats('live', now + 12 * 3600e3).find(r => r.k === 'breakout').judgedN, 0);
  // 유령도 확실히 나쁘면 3일이 지나도 하루씩 더 쉼 (이유에 유령 성적)
  save('entryOff', { probe: { until: now + 3 * 86400e3, at: now, why: '최근 16번 평균 -0.5%' } });
  save('autGhost', [...Array(9)].map((_, i) => ({ kind: 'entry', type: 'probe', market: `KRW-P${i}`, mode: 'live', at: now + (i + 1) * 60e3, price: 100, stopPct: 0.8, targetPct: 1.6, sim: -0.4 - i * 0.01, pct: -0.4 - i * 0.01 })));
  const later = now + 3 * 86400e3 + 1, p = J.entryOff(cfg, 'probe', later);
  assert.ok(p && p.until === later + 86400e3 && /쉬는 동안 막힌 9건도 평균 -0\.44%/.test(p.why), JSON.stringify(p));
  save('journal', [{ ...T('meet', -0.5, t0), probe: true }]);
  const row = J.entryStats('live', later).find(r => r.k === 'probe');
  assert.equal(row.ghostN, 9); assert.equal(row.ghostAvg, -0.44); assert.ok(row.offUntil);
  // 유령이 모자라면 예전처럼 3일 뒤 다시 켬
  save('autGhost', []); save('entryOff', { probe: { until: now + 3 * 86400e3, at: now, why: 'x' } });
  assert.equal(J.entryOff(cfg, 'probe', later), null);
  save('journal', []); save('entryOff', {}); save('autGhost', []);
});

test('👻 엔진: 부검 규칙에 막힌 매수·안 온 눌림은 유령으로 · 눌림으로 산 거래는 원래 값 · 넓힌 손절은 원래 손절을 남김', async () => {
  const { e } = await engine();
  const { load } = await import('../../app/js/store.js');
  const { ghosts } = await import('../../app/js/autopsy.js');
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 3, maxTradesPerDay: 9, scout: false, btcGuard: false, breadth: false, maxPositionPct: 30, minSizePct: 50, extraBuy: true, confirmEntry: false, autopsy: true, feeGate: true, codeCrew: true, splitBuy: false, scoreSize: false, agreeSize: false, dangerSize: false, probeBand: 0 });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0; e.st.positions = []; e.st.recentNo = {}; e.st.waits = [];
  let px = 1000;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px })) };
  const pick = (m, buy = 60) => ({ market: m, name: m, ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: buy, paceX: 1 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, sf: { m5: { atrPct: 0.5 } }, f: { atrPct: 0.5 }, book: { spreadPct: 0.02 } });
  const res = (m, buy) => ({ market: m, name: m, decision: 'BUY', regime: 'risk_on', pick: pick(m, buy), plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} });
  save('autGhost', []);
  try {
    // 회의 전 점검(preVeto)·매수 직전(propose) 둘 다 막힌 매수를 남김
    save('autRules', { active: ['buy55'] });
    assert.equal(e.preVeto(pick('KRW-A', 40)).kind, 'autopsy');
    assert.equal(await e.propose(res('KRW-B', 40)), 'autopsy');
    const gs = ghosts();
    assert.deepEqual(gs.map(g => [g.kind, g.market, g.pre || 0, g.ids]), [['skip', 'KRW-A', 1, ['buy55']], ['skip', 'KRW-B', 0, ['buy55']]]);
    assert.ok(gs.every(g => g.price === 1000 && g.stopPct > 0 && g.targetPct > g.stopPct && g.mode === 'dry' && g.ent?.buy === 40));
    // 눌림 규칙: 안 오면 dipmiss 유령 (원래 값·계획·대기 시작 시각)
    save('autRules', { active: ['dip02'] });
    assert.equal(await e.propose(res('KRW-C')), 'buy');
    const since = e.st.pending.dip.since; e.st.pending.dip.until = Date.now() - 1;
    assert.equal(await e.checkDip(), 'cancel');
    const dm = ghosts().at(-1);
    assert.deepEqual([dm.kind, dm.market, dm.price, dm.d, dm.at], ['dipmiss', 'KRW-C', 1000, 0.2, since]);
    // 눌림이 와서 사면: 포지션에 원래 값(px0)·시각(t0)
    assert.equal(await e.propose(res('KRW-D')), 'buy');
    const s2 = e.st.pending.dip.since; px = 997;
    assert.equal(await e.checkDip(), 'buy');
    const pos = e.st.positions.find(p => p.market === 'KRW-D');
    assert.equal(pos.px0, 1000); assert.equal(pos.t0, s2);
    // 손절 넓힘: 넓히기 전 손절·목표(sp0·tp0)를 남김
    px = 1000; save('autRules', { active: ['wide'] });
    assert.equal(await e.propose(res('KRW-E')), 'buy');
    const pw = e.st.positions.find(p => p.market === 'KRW-E');
    assert.equal(pw.sp0, 0.8); assert.ok(pw.tp0 > 0);
    assert.ok((1 - pw.initStop / pw.entry) * 100 > pw.sp0 + 0.1, '실제 손절은 넓힌 값');
  } finally { save('autRules', { active: [] }); save('autGhost', []); }
});

test('🎯 v154 코드가 기준값으로 채운 확신(noCal)은 확신 기준 보정·승우 채점에서 뺌', () => {
  const tr = (pct, conf, o = {}) => ({ why: 'stop', pct, pnl: pct * 1000, conf, mode: 'live', holdMin: 20, ...o });
  const cfg = { mode: 'live', minConfidence: 65 };
  // 기준값(65)으로 채운 ⏱ 타이밍 맛보기 20건이 손해여도 기준을 올리지 않음 (승우 확신이 아님)
  save('journal', [...Array(20)].map(() => tr(-0.3, 65, { noCal: true })).concat([...Array(12)].map(() => tr(0.4, 80))));
  assert.equal(J.confCalib(cfg).need, 65); assert.match(J.confCalib(cfg).why, /거래 12\/30건/);
  save('journal', [...Array(20)].map(() => tr(-0.3, 65)).concat([...Array(12)].map(() => tr(0.4, 80)))); // 같은 숫자라도 진짜 확신이면 그대로 셈 → 올림
  assert.equal(J.confCalib(cfg).need, 70);
  save('journal', []);
  // 승우 예측 채점(직급)에서도 뺌
  const p = (hit, o = {}) => ({ src: 'ACE', verdict: 'BUY', conf: 65, hit, ret: hit ? 1 : -1, ...o });
  const lv = J.levels([...Array(10)].map(() => p(true)).concat([...Array(30)].map(() => p(false, { noCal: true }))));
  assert.deepEqual([lv.ACE.n, lv.ACE.hit], [10, 100]);
});

// v154: ⭐ 가산점 꺼짐은 "규칙대로 팔았으면"(xr, 비용 뺌)으로 판단. 1시간 뒤 가격(ret, 비용 전)은 표에만
test('⭐ 점수대 꺼짐: xr 30건부터 xr 로 (ret 은 보여 주기만) · 기준 근처 xr 보다 못해도 꺼짐 · xr 적으면 예전 ret 시험', () => {
  const P = (total, ret, xr) => ({ src: 'TEAM', verdict: 'BUY', total, need: 2, ret, ...(xr != null ? { xr } : {}), market: 'KRW-A', at: '', horizonH: 1 });
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  // 1시간 뒤 +0.1%(비용 전)로는 플러스지만 규칙대로 팔면 −0.08% → 꺼짐 (예전엔 켜져 있었음)
  const rows = [...Array(30)].map(() => P(4, 0.1, -0.08)).concat([...Array(20)].map(() => P(2.5, 0.05, -0.2)));
  let b = J.scoreBands(cfg, 600, rows);
  assert.equal(b.strong.avg, 0.1); assert.equal(b.xr.use, true); assert.equal(b.xr.strong.avg, -0.08);
  assert.equal(b.off, true); assert.match(b.why, /규칙대로 팔았으면 평균 -0\.08%.*마이너스.*자동 꺼짐/);
  // 플러스여도 기준 근처(통과) 점수대보다 못하면 꺼짐
  b = J.scoreBands(cfg, 600, [...Array(30)].map(() => P(4, 0.5, 0.05)).concat([...Array(20)].map(() => P(2.5, 0.1, 0.12))));
  assert.equal(b.off, true); assert.match(b.why, /기준 근처 점수\(0\.12%\)보다 못함/);
  // 통과 점수대보다 나으면 유지
  b = J.scoreBands(cfg, 600, [...Array(30)].map(() => P(4, -0.1, 0.2)).concat([...Array(20)].map(() => P(2.5, 0.1, 0.05))));
  assert.equal(b.off, false); assert.match(b.why, /✓ 높은 점수 후보를 규칙대로 팔았으면 평균 \+0\.2%/);
  // xr 이 29건뿐이면 예전처럼 1시간 뒤 가격으로 (xr 없는 옛 기록 포함)
  b = J.scoreBands(cfg, 600, [...Array(29)].map(() => P(4, 0.6, -0.5)).concat([...Array(15)].map(() => P(2.5, 0.1))));
  assert.equal(b.xr.use, false); assert.equal(b.off, false); assert.match(b.why, /29\/30건 모이면/);
  // strongOn 도 xr 로
  save('preds', rows); assert.equal(J.strongOn(cfg), false); save('preds', []);
});

test('⬇ v154 리뷰: 눌림 규칙으로 산 포지션·거래에 기다린 칸(dipD)을 남김 (부검이 실제 체결로 채점)', async () => {
  const { e } = await engine();
  const J = await import('../../app/js/journal.js');
  Object.assign(e.cfg, { mode: 'dry', capitalKRW: 1e6, maxOpen: 3, maxTradesPerDay: 6, scout: false, btcGuard: false, maxPositionPct: 30, confirmEntry: false });
  e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e6; e.st.cash = 1e6; e.st.day.aiKRW = 0; e.st.positions = [];
  let px = 1000;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px })) };
  const pick = { market: 'KRW-A', name: 'A', ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 60, paceX: 1 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} };
  save('autRules', { active: ['dip02'] });
  try {
    assert.equal(await e.propose({ market: 'KRW-A', name: 'A', decision: 'BUY', regime: 'risk_on', pick, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, guard: { size_multiplier: 1, premortem: '' }, ace: { confidence: 80 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} }), 'buy');
    px = 997; assert.equal(await e.checkDip(), 'buy');
    const p = e.st.positions[0];
    assert.deepEqual([p.px0, p.dipD], [1000, 0.2]);
    await e.close(p, 'stop', 990);
    assert.equal(J.trades().at(-1).dipD, 0.2);
  } finally { save('autRules', { active: [] }); }
});
