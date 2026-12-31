// 화면 꺼짐 복귀 · 빗썸 장애 · 변화 없으면 회의 건너뛰기 · 스테이블코인 · SIM 성적표 · 직원별 비용
import test from 'node:test';
import assert from 'node:assert/strict';
import { unchanged } from '../../app/js/engine.js';
import { isStable } from '../../app/js/market.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.cfg.style = 'swing'; e.cfg.dipWait = true; e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = Date.now(); // 분석은 돌리지 않음
  return { e, said };
}
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 980, initStop: 980, target: 1040, openedAt: Date.now() - 3600e3, mode: 'dry', ...o });

test('스테이블코인은 후보에서 뺌', () => {
  assert.equal(isStable('KRW-USDT'), true); assert.equal(isStable('USDC'), true); assert.equal(isStable('KRW-BTC'), false);
});

test('변화 없으면 회의 건너뜀, 가격이 움직이거나 후보가 바뀌거나 오래됐으면 다시 회의', () => {
  const now = Date.now();
  const prev = { at: now - 40 * 60e3, decision: 'HOLD', picks: [{ m: 'KRW-BTC', px: 100, atr: 0.6 }] };
  const snap = px => ({ picks: [{ market: 'KRW-BTC', ticker: { price: px }, f: { atrPct: 0.6 } }] });
  assert.equal(unchanged(prev, snap(100.3), 45, now), true);
  assert.equal(unchanged(prev, snap(101), 45, now), false, '1% 움직임');
  assert.equal(unchanged({ ...prev, decision: 'BUY' }, snap(100.3), 45, now), false);
  assert.equal(unchanged({ ...prev, at: now - 200 * 60e3 }, snap(100.3), 45, now), false, '오래됨');
  assert.equal(unchanged(prev, { picks: [{ market: 'KRW-ETH', ticker: { price: 100 }, f: {} }] }, 45, now), false, '다른 후보');
  assert.equal(unchanged(null, snap(100), 45, now), false);
});

test('화면이 꺼진 동안 손절선을 지났으면 켜자마자 정리', async () => {
  const { e, said } = await engine();
  e.st.positions = [pos()];
  const t0 = Date.now() - 20 * 60e3;
  S.save('lastTick', t0);
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? '1e8' : '990', trade_timestamp: Date.now() })),
    candles: async () => Array.from({ length: 20 }, (_, i) => ({ candle_date_time_kst: kst(t0 + i * 60e3), high_price: '1000', low_price: i === 5 ? '975' : '995', trade_price: '990' })),
    warnings: async () => [],
  };
  e.broker = { sell: async (st, p, px) => ({ proceeds: p.qty * px, avg: px, fee: 0, qty: p.qty }) };
  await e.tick();
  assert.equal(e.st.positions.length, 0);
  assert.ok(said.some(t => t.includes('20분 꺼져')));
  assert.ok(said.some(t => t.includes('손절선')));
  assert.equal(J.trades().at(-1).why, 'stop');
});

test('꺼진 동안 목표가를 찍고 내려왔으면 손절선을 본전으로', async () => {
  const { e, said } = await engine();
  const p = pos(); e.st.positions = [p];
  const t0 = Date.now() - 10 * 60e3;
  S.save('lastTick', t0);
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? '1e8' : '1020' })),
    candles: async () => Array.from({ length: 10 }, (_, i) => ({ candle_date_time_kst: kst(t0 + i * 60e3), high_price: i === 3 ? '1045' : '1020', low_price: '1010', trade_price: '1020' })),
    warnings: async () => [],
  };
  await e.tick();
  assert.equal(e.st.positions.length, 1);
  assert.ok(p.stop > 1000, '본전 이상');
  assert.ok(said.some(t => t.includes('목표가')));
});

test('빗썸 시세가 3번 연달아 안 오면 새 매수 막고, 돌아오면 풀림', async () => {
  const { e, said } = await engine();
  S.save('lastTick', Date.now());
  let up = false;
  e.api = { ticker: async () => { if (!up) throw new Error('503'); return [{ market: 'KRW-BTC', trade_price: '1e8', trade_timestamp: Date.now() }]; }, warnings: async () => [] };
  for (let i = 0; i < 3; i++) { e.lastHealth = 0; await e.tick(); }
  assert.match(e.block(e.ph()), /빗썸 응답 이상/);
  assert.ok(said.some(t => t.includes('🚧')));
  up = true; e.lastHealth = 0; await e.tick();
  assert.equal(e.down, null);
  assert.ok(said.some(t => t.includes('정상으로')));
});

test('비트코인 체결이 5분 넘게 없으면 점검 의심', async () => {
  const { e } = await engine();
  S.save('lastTick', Date.now());
  e.api = { ticker: async () => [{ market: 'KRW-BTC', trade_price: '1e8', trade_timestamp: Date.now() - 9 * 60e3 }], warnings: async () => [] };
  e.lastHealth = 0; await e.tick();
  assert.match(e.down?.why || '', /체결/);
  // 초 단위 시각도 이해하고, 형식이 이상하면(아주 오래 전) 막지 않음
  e.down = null; e.api = { ticker: async () => [{ market: 'KRW-BTC', trade_price: '1e8', trade_timestamp: Math.floor(Date.now() / 1000) }] };
  e.lastHealth = 0; await e.tick(); assert.equal(e.down, null);
  e.api = { ticker: async () => [{ market: 'KRW-BTC', trade_price: '1e8', trade_timestamp: 1700000 }] };
  e.lastHealth = 0; await e.tick(); assert.equal(e.down, null);
});

test('SIM 성적표와 직원별 비용', () => {
  S.save('preds', [
    { src: 'SIM', verdict: 'UP', ret: 1.2 }, { src: 'SIM', verdict: 'UP', ret: -0.2 },
    { src: 'SIM', verdict: 'SKIP', ret: -0.5 }, { src: 'SIM', verdict: 'SKIP', ret: null },
  ]);
  const c = J.simCard();
  assert.deepEqual(c.pass, { n: 2, avg: 0.5, upRate: 50 });
  assert.equal(c.fail.n, 1);
  assert.equal(J.stats('dry').preds, 0, 'SIM 기록은 팀 성적표에 안 섞임');
  S.save('aicost', {});
  J.addCost('2026-12-15', 'NOVA', 100); J.addCost('2026-12-15', 'ZEN', 50); J.addCost('2026-12-14', 'NOVA', 30); J.addCost('2026-12-15', 'X', 0);
  assert.deepEqual(J.costByAgent('2026-12-15'), [['NOVA', 100], ['ZEN', 50]]);
  assert.deepEqual(J.costByAgent('2026-12-01')[0], ['NOVA', 130]);
});

test('NOVA: 1시간 안이면 짧은 검색(새 소식·새 코인만), 지나면 전체 검색', async () => {
  const { newsPlan } = await import('../../app/js/agents.js');
  const now = Date.now(), picks = [{ market: 'KRW-BTC' }, { market: 'KRW-SOL' }];
  const cache = { date: '2026-12-15', at: now - 20 * 60e3, fullAt: now - 40 * 60e3, coins: ['KRW-BTC'] };
  assert.deepEqual(newsPlan(cache, picks, '2026-12-15', now), { mode: 'light', newCoins: ['KRW-SOL'], sinceMin: 20 });
  assert.equal(newsPlan({ ...cache, fullAt: now - 61 * 60e3 }, picks, '2026-12-15', now).mode, 'full');
  assert.equal(newsPlan({ ...cache, date: '2026-12-14' }, picks, '2026-12-15', now).mode, 'full');
  assert.equal(newsPlan(null, picks, '2026-12-15', now).mode, 'full');
});

test('급변 감지: 코인이 ATR×2(최소 1.5%) 넘게 오르면 회의 앞당김, 너무 잦으면 안 함', async () => {
  const { e } = await engine();
  e.block = () => '';
  const now = Date.now();
  e.st.lastCycle = now - 20 * 60e3; e.st.lastEarly = 0;
  e.st.watch = { at: now - 20 * 60e3, coins: [{ m: 'KRW-SOL', name: '솔라나', px: 100, atr: 0.6 }], btc: 1e8 };
  let solPx = 101;
  e.api = { ticker: async ms => ms.map(m => ({ market: m, trade_price: m === 'KRW-BTC' ? '100000000' : String(solPx) })) };
  assert.equal(await e.surge(now), null, '1%는 급변 아님');
  solPx = 102;
  assert.match(await e.surge(now), /솔라나 2% 급등/);
  e.st.lastEarly = now - 5 * 60e3;
  assert.equal(await e.surge(now), null, '앞당긴 회의 15분 간격');
  e.st.lastEarly = 0; e.st.lastCycle = now - 5 * 60e3;
  assert.equal(await e.surge(now), null, '지난 분석 10분 안');
  e.st.lastCycle = now - 20 * 60e3; solPx = 100;
  e.api = { ticker: async ms => ms.map(m => ({ market: m, trade_price: m === 'KRW-BTC' ? '101200000' : '100' })) };
  assert.match(await e.surge(now), /비트코인 1.20% 급등/);
});

test('관망 이유 통계 + 점수 기준', async () => {
  const J = await import('../../app/js/journal.js');
  const { scoreNeed } = await import('../../app/js/agents.js');
  assert.equal(scoreNeed('risk_on'), 1); assert.equal(scoreNeed('neutral'), 1.5); assert.equal(scoreNeed('risk_off'), 2);
  for (const r of ['sim', 'sim', 'zen', 'buy']) J.addOutcome(r);
  const st = J.outcomeStats(Date.now() - 60e3);
  assert.deepEqual(st[0], ['sim', 2]);
  assert.equal(st.reduce((t, x) => t + x[1], 0), 4);
  assert.ok(J.OUTCOME_LABEL.conf && J.OUTCOME_LABEL.same);
});

test('NOVA 검색 실패: 이전 정리 재사용, 없으면 0점 (관망 근거 아님)', async () => {
  const { newsFallback, searchErrText } = await import('../../app/js/agents.js');
  assert.equal(searchErrText(['max_uses_exceeded', 'max_uses_exceeded']), '검색 횟수 한도에 걸림');
  const cache = { date: '2026-12-16', at: Date.now() - 20 * 60e3, mood: '중립', news: [{ title: 'a' }], items: [{ market: 'KRW-BTC', score: 1 }] };
  const a = newsFallback(cache, '2026-12-16', ['too_many_requests']);
  assert.ok(a.stale && a.items[0].score === 1 && /20분 전/.test(a.summary) && /악재가 아니/.test(a.summary));
  const b = newsFallback(cache, '2026-12-17', ['unavailable']);
  assert.deepEqual(b.items, []); assert.ok(/0점/.test(b.summary));
});

test('팀 눈높이 검사: 과열·하락 추세·롱 과열·비트코인 급락장은 회의 전에 뺌', async () => {
  const { teamCheck } = await import('../../app/js/market.js');
  const up = { trend1h: 'up', aboveEma20: true, ema20over50: true, macdTurn: 'none', volZ: 0, rsi14: 60, atrPct: 0.8, ret1h: 1, vsVwapPct: 0.5 };
  assert.equal(teamCheck(up, null, 0).ok, true);
  assert.match(teamCheck({ ...up, rsi14: 80 }, null, 0).why, /과열/);
  assert.match(teamCheck({ ...up, ret1h: 9 }, null, 0).why, /급등/);
  const down = teamCheck({ ...up, trend1h: 'down', aboveEma20: false }, null, 0);
  assert.equal(down.ok, false); assert.match(down.why, /1시간 하락 추세/);
  assert.equal(teamCheck(up, { fundingPct: 0.1 }, 0).ok, true); // 점수 2 → 1, 아직 통과
  const both = teamCheck(up, { fundingPct: 0.1 }, -4); // 기준 1.5, 점수 1
  assert.equal(both.ok, false); assert.match(both.why, /비트코인 하루 등락 -4%/); assert.match(both.why, /롱 과열/);
});

test('회의 → 매수 전환율', async () => {
  const J = await import('../../app/js/journal.js');
  const t0 = Date.now();
  J.addOutcome('buy', { regime: 'neutral', picks: [{ m: 'KRW-XRP', team: 2, trend1h: 'up' }] });
  J.addOutcome('zen', { regime: 'neutral', picks: [{ m: 'KRW-SOL', team: 0.5, trend1h: 'down' }] });
  J.addOutcome('sim');
  const c = J.conversion(t0 - 1);
  assert.equal(c.n, 2); assert.equal(c.buys, 1); assert.equal(c.rate, 50);
  assert.equal(c.teamBuy, 2); assert.equal(c.teamHold, 0.5); assert.equal(c.downHold, 100);
});

test('반납 정리까지 30분 미만이면 회의를 열지 않음 (AI 비용 아낌)', async () => {
  const { e, said } = await engine();
  e.cfg.schedule.flattenMin = 30;
  e.ph = () => ({ phase: 'trade', minutesLeft: 50, end: 1260, kst: { date: e.st.day.date, min: 1210 } });
  await e.cycle(true);
  assert.match(said.join('\n'), /20분뿐이라/);
  assert.equal(e.busy, false);
});

// ⏳ 눌림 대기
const waitItem = (o = {}) => ({ market: 'KRW-XRP', name: '엑스알피', entry: 990, ref: 1010, dropPct: 2, atrPct: 1, by: 'ZEN', setAt: Date.now() - 10 * 60e3, expiresAt: Date.now() + 50 * 60e3, regime: 'risk_on', zen: { thesis: '논리', invalidation: '무효', key_evidence: ['[T1]'] }, bull: '사자', bear: '말자', views: { t: { market: 'KRW-XRP', score: 2, view: '좋음' } }, ...o });
const bars = (n, step) => { const t0 = Date.now() - n * step * 60e3; return Array.from({ length: n }, (_, i) => { const p = 1000 + Math.sin(i / 5) * 5 + i * 0.05; return { candle_date_time_kst: kst(t0 + i * step * 60e3), opening_price: p, high_price: p * 1.003, low_price: p * 0.997, trade_price: p, candle_acc_trade_price: 1e8, candle_acc_trade_volume: 1e5 }; }).reverse(); };
function waitApi(px) {
  return {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : px, signed_change_rate: 0.01, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async (m, unit, n) => bars(n, unit === 60 ? 60 : 15),
    orderbook: async () => [], warnings: async () => [],
  };
}

test('눌림 가격에 오면 새 수치로 재확인하고 결재 카드를 올림', async () => {
  const { e, said } = await engine();
  e.cfg.simGate = false; e.cfg.protect = false; // 이 테스트는 시뮬·보호 장치와 무관하게 재확인 흐름만 봄 (앞 테스트의 손절 기록이 남아 있음)
  e.st.waits = [waitItem()];
  e.api = waitApi(988);
  const asked = [];
  e.llm = { ask: async q => { asked.push(q.who); return { json: { decision: 'BUY', confidence: 70, stop_price: 975, target_price: 1015, size_multiplier: 0.8, premortem: '밀리면 손절', summary: '논리가 살아 있어요' } }; } };
  assert.equal(await e.checkWaits(), null);                  // 🪃 닿기만 함 → 반등 확인 대기
  assert.equal(e.st.waits[0].touch.low, 988); assert.deepEqual(asked, []);
  assert.ok(said.some(t => t.includes('🪃')));
  e.api = waitApi(991.5);                                     // 바닥 988에서 +0.35% (ATR 1% × 0.3 = 0.3% 넘음)
  const tag = await e.checkWaits();
  assert.equal(tag, 'buy');
  assert.deepEqual(asked, ['ACE']);
  assert.equal(e.st.pending.market, 'KRW-XRP');
  assert.equal(e.st.waits.length, 0);
  assert.ok(said.some(t => t.includes('기다리던 가격')));
  e.st.pending = null;
});

test('눌림 대기: 아직 안 내려왔으면 그대로, 시간이 지나면 끝, 한 번에 뚫고 밀리면 접음', async () => {
  const { e, said } = await engine();
  e.llm = { ask: async () => { throw new Error('AI 부르면 안 됨'); } };
  e.st.waits = [waitItem()];
  e.api = waitApi(995);
  assert.equal(await e.checkWaits(), null);
  assert.equal(e.st.waits.length, 1);
  e.api = waitApi(970); // 990의 -1.5% 아래
  assert.equal(await e.checkWaits(), null);
  assert.equal(e.st.waits.length, 0);
  assert.ok(said.some(t => t.includes('뚫고')));
  e.st.waits = [waitItem({ expiresAt: Date.now() - 1 })];
  await e.checkWaits();
  assert.equal(e.st.waits.length, 0);
  assert.ok(said.some(t => t.includes('안 내려와서')));
});

test('addWaits: 같은 코인은 새 것으로, 최대 3개, 끄면 저장 안 함', async () => {
  const { e } = await engine();
  e.st.waits = [];
  e.addWaits(['A', 'B', 'C', 'D'].map(m => waitItem({ market: 'KRW-' + m })));
  assert.deepEqual(e.st.waits.map(w => w.market), ['KRW-B', 'KRW-C', 'KRW-D']);
  e.addWaits([waitItem({ market: 'KRW-C', entry: 900 })]);
  assert.equal(e.st.waits.find(w => w.market === 'KRW-C').entry, 900);
  e.st.waits = []; e.cfg.waitEntry = false;
  e.addWaits([waitItem()]);
  assert.equal(e.st.waits.length, 0);
  e.cfg.waitEntry = true;
});

test('오토 종료 시각: 전량 매도를 골랐으면 보유 코인을 모두 팔고, 안 골랐으면 그대로 관리', async () => {
  for (const sellAtEnd of [true, false]) {
    const { e, said } = await engine();
    let done = null; const base = e.ui;
    e.ui = new Proxy({}, { get: (_, k) => k === 'autoDone' ? ok => { done = ok; } : base[k] });
    e.llm = { ...e.llm, ready: true };
    e.st.positions = [pos(), pos({ id: 'p2', market: 'KRW-ETH', name: '이더리움', entry: 1000 })];
    e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? '1e8' : '1005', trade_timestamp: Date.now() })), candles: async () => [], warnings: async () => [] };
    e.broker = { sell: async (st, p, px) => ({ proceeds: p.qty * px, avg: px, fee: 0, qty: p.qty }) };
    e.startAuto({ coins: [], maxBuys: 3, untilMs: Date.now() + 60e3, minConf: 70, sellAtEnd });
    assert.equal(e.st.auto.sellAtEnd, sellAtEnd);
    e.st.auto.untilMs = Date.now() - 1;
    await e.tick();
    assert.equal(e.st.auto.on, false);
    if (sellAtEnd) {
      assert.equal(e.st.positions.length, 0); assert.equal(done, true);
      assert.equal(J.trades().at(-1).why, 'autoend');
      assert.ok(said.some(t => t.includes('모두 정리')));
    } else {
      assert.equal(e.st.positions.length, 2); assert.equal(done, null);
    }
  }
});

test('🪃 눌림 반등 확인: 닿음 → 반등이면 삼 · 10분 안 반등 없으면 접음 · 너무 올라가면 추격 안 함 · 더 밀리면 칼', async () => {
  const { bounceStep } = await import('../../app/js/engine.js');
  const w = () => ({ entry: 1000, atrPct: 0.4 });           // 반등 기준 max(0.15, 0.12) = 0.15%
  let x = w();
  assert.equal(bounceStep(x, 1001, 0), 'wait');
  assert.equal(bounceStep(x, 999, 0), 'touch');
  assert.equal(bounceStep(x, 997, 60e3), 'wait'); assert.equal(x.touch.low, 997);
  assert.equal(bounceStep(x, 998.6, 120e3), 'buy');          // 997 × 1.0015 = 998.5
  x = w(); bounceStep(x, 999, 0);
  assert.equal(bounceStep(x, 999.5, 11 * 60e3), 'timeout');
  x = w(); bounceStep(x, 999, 0);
  assert.equal(bounceStep(x, 1004, 60e3), 'late');           // 진입가 +0.3% 넘음
  x = w(); bounceStep(x, 999, 0);
  assert.equal(bounceStep(x, 993, 60e3), 'knife');           // 1000 × (1 − 0.6%) 아래
  assert.equal(bounceStep(w(), 990, 0), 'knife');
});

test('🧷 지훈이 너무 일찍 판다는 채점이면 약한 신호에선 팔지 않고 손절선만 올림', async () => {
  const { normalize, sellTooEarly, weakSoft } = await import('../../app/js/sellmeet.js');
  const pos = { entry: 1000, stop: 990, target: 1020 };
  const weak = '최고 +1.38%에서 +0.63%로 수익 절반 넘게 반납', strong = '1분 만에 -0.8% 급락 (거래대금 평소의 4.0배)';
  assert.ok(weakSoft(weak) && weakSoft('호가가 매도 쪽으로 크게 쏠림 (쏠림 -0.6)') && !weakSoft(strong));
  assert.equal(sellTooEarly({ sold: { n: 6, good: 33 } }), true);
  assert.equal(sellTooEarly({ sold: { n: 4, good: 0 } }), false);
  assert.equal(sellTooEarly({ sold: { n: 9, good: 60 } }), false);
  const a = normalize({ decision: 'SELL_ALL' }, weak, pos, 1006, { holdWeak: true });
  assert.equal(a.act, 'stop'); assert.ok(Math.abs(a.stop - 1006 * 0.997) < 1e-9);
  assert.equal(normalize({ decision: 'SELL_HALF' }, weak, pos, 1006, { holdWeak: false }).act, 'half');
  assert.equal(normalize({ decision: 'SELL_ALL' }, strong, pos, 1006, { holdWeak: true }).act, 'sell');   // 진짜 급락은 그대로 팖
  assert.equal(normalize({ decision: 'SELL_ALL' }, 'target', pos, 1020, { holdWeak: true }).act, 'sell'); // 목표가·20분 점검은 상관없음
});

test('🎯 흔들림 예측 보정: 실제가 예측보다 낮으면 배수 < 1, 200건 미만이면 1', async () => {
  const { noiseFactor } = await import('../../app/js/journal.js');
  const rows = n => Array.from({ length: n }, (_, i) => ({ ret30: 0, pNoise: 30, hit20: i % 10 < 2 }));  // 예측 30%, 실제 20%
  assert.deepEqual(noiseFactor(rows(250)), { x: 0.67, n: 250 });
  assert.equal(noiseFactor(rows(100)).x, 1);
  assert.equal(noiseFactor(Array.from({ length: 300 }, () => ({ ret30: 0, pNoise: 30, hit20: false }))).x, 0.5);
  const { stopMap } = await import('../../app/js/sim.js');
  const bars = Array.from({ length: 200 }, (_, i) => { const c = 1000 + Math.sin(i / 2) * 6; return { close: c, high: c + 2, low: c - 2 }; });
  const a = stopMap(bars, 0.1), b = stopMap(bars, 0.1, { noiseX: 0.5 });
  assert.ok(b.rows.every((r, i) => r.pNoiseRaw === a.rows[i].pNoiseRaw && r.pNoise20 <= a.rows[i].pNoise20));
  assert.ok(b.recommend == null || a.recommend == null || b.recommend <= a.recommend);
});
