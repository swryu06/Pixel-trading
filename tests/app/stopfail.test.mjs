// 🚨 손절 매도가 안 될 때 (v158): 응답 없는 요청 끊기 · 30초/3번 실패 알림 · 계좌에 이미 없으면 '수동 정리' 기록 · 📏 신호→체결
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bithumb, BithumbError, TIMEOUT } from '../../app/js/bithumb.js';
import { Broker } from '../../app/js/broker.js';
import { STOPFAIL } from '../../app/js/engine-sell.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { newTrades, tradeRows } from '../../app/js/review.js';
import { testRule, RULES } from '../../app/js/autopsy.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
// 시간 한도를 잠깐 짧게 (테스트가 8~10초 기다리지 않게)
async function shortTimeout(f) {
  const old = { ...TIMEOUT };
  Object.assign(TIMEOUT, { getMs: 40, orderMs: 60 });
  try { return await f(); } finally { Object.assign(TIMEOUT, old); }
}

test('⏱ 응답 없는 요청: 조회 8초 · 주문 10초 한도, 끊기 신호를 보내고 결과 모름(network)으로', async () => {
  assert.deepEqual([TIMEOUT.getMs, TIMEOUT.orderMs], [8e3, 10e3]);
  await shortTimeout(async () => {
    let sig = null;
    const hang = (url, opt) => { sig = opt.signal; return new Promise(() => {}); }; // 끊기 신호도 무시하는 최악의 경우
    const t0 = Date.now();
    await assert.rejects(new Bithumb({ key: 'k', secret: 's' }, hang).accounts(), e => e instanceof BithumbError && e.kind === 'network' && e.timeout === true && /8|0.04초/.test(e.message));
    assert.ok(Date.now() - t0 < 1000);
    assert.equal(sig?.aborted, true, '끊기 신호를 보냄');
    // 주문(보내기)도 시간 초과 → network: broker 가 '결과 모름'으로 잔고 확인
    const t1 = Date.now();
    const respects = (url, opt) => new Promise((_, rej) => opt.signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
    await assert.rejects(new Bithumb({ key: 'k', secret: 's' }, respects).sellMarket('KRW-XRP', 1), e => e.kind === 'network' && e.timeout === true);
    assert.ok(Date.now() - t1 >= 50, '주문은 더 길게 기다림');
    // 본문이 멈춰도 끊음
    const slowBody = async () => ({ ok: true, status: 200, text: () => new Promise(() => {}) });
    await assert.rejects(new Bithumb({}, slowBody).ticker('KRW-BTC'), e => e.timeout === true);
    // 제때 오면 그대로
    assert.deepEqual(await new Bithumb({}, async () => new Response('[1]', { status: 200 })).ticker('KRW-BTC'), [1]);
  });
});

// 가짜 빗썸 (잔고·주문)
function liveApi({ coin = 100, krw = 0 } = {}) {
  const bal = { XRP: coin, KRW: krw }, calls = [];
  const api = {
    calls, bal, px: 1000,
    accounts: async () => { calls.push('accounts'); if (api.accFail) throw api.accFail; return Object.entries(bal).map(([currency, b]) => ({ currency, balance: String(b) })); },
    sellMarket: async (m, v) => { calls.push('sell'); return api.onSell(m, v); },
    order: async () => api.onOrder(),
    cancel: async () => {},
    orders: async () => [],
    ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: String(api.px) })),
    warnings: async () => [], candles: async () => [], orderbook: async () => [],
    onSell: async () => ({ uuid: 'S' }),
    onOrder: async () => ({ state: 'done', trades: [{ volume: '100', funds: '98000' }], paid_fee: '39.2' }),
  };
  return api;
}
const tmo = () => Object.assign(new BithumbError(0, '빗썸이 10초 넘게 응답하지 않아 끊었습니다', 'network'), { timeout: true });

test('⏱ 매도 주문이 시간 초과 + 잔고 그대로: 기록을 남겨 다음 매도 때 먼저 잔고로 확인 → 늦게 팔렸으면 두 번 팔지 않음', async () => {
  const api = liveApi();
  const st = { positions: [] };
  const b = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0 }, { state: () => st, save: () => {} });
  const pos = { id: 'T1', market: 'KRW-XRP', qty: 100, mode: 'live' };
  st.positions = [pos];
  api.onSell = async () => { throw tmo(); };
  await assert.rejects(b.sell(st, pos, 990, 'stop'), e => e.timeout);
  assert.equal(st.orderIntents.length, 1, '시간 초과는 기록을 남김');
  assert.equal(b.leftover(st).length, 1, '보내는 중 표시는 풀림');
  // 그사이 빗썸이 늦게 처리함 → 다음 시도는 주문 없이 판 것으로
  api.bal.XRP = 0; api.bal.KRW += 98960.4;
  api.onSell = async () => { throw new Error('두 번 팔면 안 됨'); };
  const f = await b.sell(st, pos, 990, 'stop');
  assert.equal(api.calls.filter(c => c === 'sell').length, 1);
  assert.ok(f.recon); assert.equal(f.qty, 100); assert.equal(f.why, 'stop');
  assert.deepEqual(st.orderIntents, []);
  // 늦게도 안 팔렸으면: 다음 시도에 한 번만 다시 팖
  const api2 = liveApi(), st2 = { positions: [] };
  const b2 = new Broker(api2, { mode: 'live', feePct: 0.04, slippagePct: 0 }, { state: () => st2, save: () => {} });
  st2.positions = [pos];
  api2.onSell = async () => { throw tmo(); };
  await assert.rejects(b2.sell(st2, pos, 990, 'stop'));
  api2.onSell = async () => ({ uuid: 'S2' });
  const g = await b2.sell(st2, pos, 990, 'stop');
  assert.equal(api2.calls.filter(c => c === 'sell').length, 2); assert.equal(g.qty, 100); assert.deepEqual(st2.orderIntents, []);
});

async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], hits = { alert: 0, wake: 0 };
  const ui = new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : k === 'alert' ? () => hits.alert++ : k === 'wake' ? () => hits.wake++ : () => {} });
  const e = new Engine(ui);
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 });
  e.st.kill = false; e.st.pending = null; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  return { e, said, hits };
}
const livePos = (o = {}) => ({ id: 'L' + Math.random().toString(36).slice(2, 7), market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 5 * 60e3, mode: 'live', scalp: true, ...o });

test('🚨 손절 매도가 3번 실패하면 크게 알림 (소리·절전 화면 깨움·빨간 줄) → 60초마다 다시 → 팔리면 끝', async () => {
  const { e, said, hits } = await engine();
  const api = liveApi();
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  api.onSell = async () => { throw new BithumbError(401, '빗썸 오류 401: invalid_access_key', 'api'); };
  const pos = livePos();
  e.st.positions = [pos];
  await e.close(pos, 'stop', 990);
  await e.close(pos, 'stop', 989);
  assert.equal(hits.alert, 0, '2번까진 조용 (30초 전)');
  assert.equal(pos.exitFail.n, 2); assert.equal(pos.exitFail.why, 'stop');
  await e.close(pos, 'stop', 988);
  assert.equal(hits.alert, 1); assert.equal(hits.wake, 1);
  const line = said.at(-1);
  assert.match(line, /🚨 리플(?: T-\d+)? 손절 매도가 \d+초째 안 돼요 \(3번 실패: 빗썸 오류 401/);
  assert.match(line, /빗썸 앱에서 직접 파세요: XRP 100개 시장가/);
  assert.equal(e.exitFailLine(pos), line.replace(/^WATCH: /, ''));
  const t0 = pos.exitFail.alarmAt;
  e.exitWatch(t0 + 30e3); assert.equal(hits.alert, 1, '60초 안엔 다시 안 울림');
  e.exitWatch(t0 + STOPFAIL.everySec * 1e3 + 1); assert.equal(hits.alert, 2, '60초 뒤 다시');
  // 팔리면 포지션이 없어져 더 안 울림. 📏 신호→체결 초 · 손절선 아래 %
  api.onSell = async () => ({ uuid: 'S' });
  await e.close(pos, 'stop', 985);
  assert.equal(e.st.positions.length, 0);
  e.exitWatch(Date.now() + 10 * 60e3); assert.equal(hits.alert, 2);
  const t = J.trades().at(-1);
  assert.equal(t.why, 'stop'); assert.ok(t.lagS >= 0 && t.lagS < 5, String(t.lagS));
  assert.equal(t.overStop, +((1 - 980 / 993) * 100).toFixed(2), '993원 손절선에서 980원 체결');
});

test('🚨 응답 없이 매도가 멈춰도(실패 0번) 처음 신호 30초 뒤 알림 · 가상/직접 모드와 익절은 안 셈', async () => {
  const { e, hits, said } = await engine();
  const pos = livePos();
  e.st.positions = [pos];
  e.closing = new Set([pos.id]); // 다른 매도가 붙잡혀 있음
  await e.close(pos, 'stop', 990); // 바로 돌아오지만 시작 시각은 기록
  const since = pos.exitFail.since;
  e.exitWatch(since + 29e3); assert.equal(hits.alert, 0);
  e.exitWatch(since + STOPFAIL.afterSec * 1e3); assert.equal(hits.alert, 1);
  assert.match(said.at(-1), /빗썸 응답 기다리는 중/);
  for (const [mode, why] of [['dry', 'stop'], ['hand', 'stop'], ['live', 'target'], ['live', 'meetsell']]) {
    const q = livePos({ mode }); e.exitTrack(q, why); assert.equal(q.exitFail, undefined, `${mode} ${why}`);
  }
  for (const why of ['trailstop', 'scalpmax', 'cutoff', 'warning', 'upwarning', 'autoend', 'time']) { const q = livePos(); e.exitTrack(q, why); assert.equal(q.exitFail?.why, why); }
});

test("🧹 계좌에 이미 없으면 지금 시세로 '수동 정리' 한 번 기록 → 오늘 손익·누적 맞게, 학습엔 안 씀", async () => {
  S.save('journal', []);
  const { e, said } = await engine();
  const api = liveApi({ coin: 0, krw: 50000 });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const pos = livePos({ sit: ['surge'], via: 'upbit', conf: 80 });
  e.st.positions = [pos];
  const cum0 = e.cumOf('live').pnl, n0 = e.cumOf('live').n;
  await e.close(pos, 'stop', 970);
  const pnl = 100 * 970 * (1 - 0.0004) - 100040;
  assert.equal(e.st.positions.length, 0);
  assert.ok(Math.abs(e.st.day.realized - pnl) < 1e-6, '오늘 손익(손실 한도)에 들어감');
  assert.equal(e.cumOf('live').pnl, cum0 + Math.round(pnl)); assert.equal(e.cumOf('live').n, n0 + 1);
  const ts = J.trades();
  assert.equal(ts.length, 1);
  const t = ts[0];
  assert.equal(t.why, 'gone'); assert.equal(t.gone, true); assert.equal(t.exit, 970); assert.equal(t.pnl, Math.round(pnl));
  assert.equal(t.sit, undefined); assert.equal(t.via, undefined); assert.equal(t.conf, undefined); // 학습용 정보는 안 적음
  assert.ok(said.some(s => /이미 계좌에 없음.*수동 정리/.test(s)));
  assert.ok(!api.calls.includes('sell'), '주문은 없음');
  // 늦게 온 같은 포지션 점검이 또 와도 두 번 적지 않음
  await e.close(pos, 'stop', 960);
  assert.equal(J.trades().length, 1); assert.ok(Math.abs(e.st.day.realized - pnl) < 1e-6); assert.equal(e.cumOf('live').n, n0 + 1);
  // 학습·통계에서 빠짐: 복기 · 조건별 통계 · 매수 유형 성적 · 10분 손절 · 평균
  assert.deepEqual(newTrades({ last: '' }, ts), []);
  assert.ok(tradeRows(ts).every(r => !r.n), JSON.stringify(tradeRows(ts).filter(r => r.n)));
  assert.deepEqual(J.entryStats('live'), []);
  assert.equal(J.quickStops('live').all.n, 0);
  assert.equal(J.tradeAvg(), null);
  assert.ok(J.exitStats('live').some(x => x.why === 'gone' && x.n === 1), '매도 이유별 성적엔 수동 정리로 보임');
  // 🔬 부검 규칙 백테스트(매수 때 정보 없는 규칙 포함)에도 안 셈
  const real = Array.from({ length: 20 }, (_, i) => ({ at: new Date(Date.now() - (60 - i) * 60e3).toISOString(), market: 'KRW-A', pct: i % 3 ? 0.4 : -0.8, sit: i % 4 ? [] : ['surge'], mode: 'live', why: 'stop' }));
  const surge = RULES.find(r => r.id === 'surge');
  assert.deepEqual(testRule(surge, real.concat(ts)), testRule(surge, real));
  S.save('journal', []);
});

test('📏 측정 카드: 손절류 매도 신호→체결 초 · 손절선 아래 %', () => {
  const t = (o = {}) => ({ mode: 'live', pct: -1, why: 'stop', spR: 0.1, ...o });
  const m = J.measureStats('live', [t({ lagS: 2, overStop: 0.1 }), t({ lagS: 40, overStop: 0.5 }), t({ why: 'cutoff', lagS: 4 }), t(), t({ mode: 'dry', lagS: 99 })]);
  assert.deepEqual(m.stops, { n: 3, lag: 15.33, lagMax: 40, slow: 1, over: 0.3, overMax: 0.5 });
  assert.equal(J.measureStats('live', [t()]).stops.n, 0);
});

test('🚨 다른 매도(회의 절반)가 도는 중 손절선에 닿았다가 절반 팔고 가격이 회복되면: 지난 신호는 지우고 거짓 알림 없음', async () => {
  const { e, hits } = await engine();
  const api = liveApi();
  let release; const gate = new Promise(r => { release = r; });
  api.onSell = async () => { await gate; return { uuid: 'S' }; };
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '50', funds: '50250' }], paid_fee: '20' });
  e.api = api; e.broker = new Broker(api, e.cfg, { state: () => e.st, save: () => {} });
  const pos = livePos({ stop: 995, initStop: 990, openedAt: Date.now() - 20 * 60e3 });
  e.st.positions = [pos];
  const half = e.close(pos, 'meethalf', 1005, 0.5); // 빗썸이 느림
  await e.close(pos, 'stop', 994); // 잠금이라 바로 돌아옴 (시각만 기록)
  assert.ok(pos.exitFail);
  e.exitWatch(Date.now() + 31e3); assert.equal(hits.alert, 1, '절반 매도가 30초 넘게 멈추면 알림');
  release(); await half;
  assert.equal(pos.qty, 50); assert.ok(pos.stop > 1000, '나머지는 본전 위 손절선');
  e.exitWatch(Date.now() + 95e3); e.exitWatch(Date.now() + 160e3);
  assert.equal(hits.alert, 1, '팔려는 중이 아니면 더 안 울림'); assert.equal(pos.exitFail, undefined);
  // 다시 손절에 닿아 팔면 📏 신호→체결 초는 새로 잼 (지난 신호부터 재지 않음)
  api.onOrder = async () => ({ state: 'done', trades: [{ volume: '50', funds: '50000' }], paid_fee: '20' });
  await e.close(pos, 'stop', 1000);
  assert.equal(e.st.positions.length, 0);
  assert.ok(J.trades().at(-1).lagS < 5, String(J.trades().at(-1).lagS));
});

test('⏱ 매수 주문이 시간 초과 + 잔고 그대로: 기록을 남겨 1분 뒤 한 번 더 확인 → 늦게 사졌으면 손절·목표로 지킴 (같은 코인 또 안 삼)', async () => {
  const { e, said } = await engine();
  const bal = { XRP: 0, KRW: 1e6 }, calls = [];
  const api = { ...liveApi(), bal,
    accounts: async () => { calls.push('accounts'); return Object.entries(bal).map(([currency, b]) => ({ currency, balance: String(b) })); },
    buyMarketKRW: async () => { calls.push('market'); throw tmo(); }, // 빗썸은 늦게 받음
  };
  e.api = api; e.broker = new Broker(api, { ...e.cfg, limitBuy: false }, { state: () => e.st, save: () => {} });
  await assert.rejects(e.broker.buy(e.st, 'KRW-XRP', 50000, 1000, { stopPct: 0.7, targetPct: 1.2, scalp: true, name: '리플' }), /아직 몰라요/);
  assert.equal(e.st.orderIntents.length, 1, '시간 초과는 기록을 남김');
  await assert.rejects(e.broker.buy(e.st, 'KRW-XRP', 50000, 1000), /확인 중이라 사지 않습니다/);
  assert.equal(calls.filter(c => c === 'market').length, 1, '두 번 사지 않음');
  bal.XRP = 49.98; bal.KRW -= 50000; // 빗썸이 늦게 체결
  await e.settleIntents();
  assert.deepEqual(e.st.orderIntents, []);
  assert.equal(e.st.positions.length, 1);
  const p = e.st.positions[0];
  assert.equal(p.qty, 49.98); assert.ok(p.stop > 0 && p.stop < p.entry, '손절선으로 지킴');
  assert.ok(said.some(t => t.includes('결과를 모르던 매수가 잔고에 있어요')));
  // 늦게도 안 사졌으면 한 번 더 보고 기록만 지움
  e.st.positions = [];
  await assert.rejects(e.broker.buy(e.st, 'KRW-XRP', 50000, 1000), /아직 몰라요/);
  await e.settleIntents();
  assert.deepEqual(e.st.orderIntents, []); assert.equal(e.st.positions.length, 0);
});
