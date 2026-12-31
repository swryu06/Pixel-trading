// 💰 자산 칸 (v156): 실전 자산이 날짜가 바뀌면 '맡긴 돈'으로 돌아가던 문제 · 빗썸 실제 계좌 · 누적 손익 · 존버 비교
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';

async function engine(mode = 'live') {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode, style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.cum = undefined; e.st.acct = undefined;
  return e;
}
const tr = (at, pnl, mode = 'live') => ({ at, market: 'KRW-XRP', name: 'x', pnl, pct: pnl / 1000, why: 'target', mode, holdMin: 5 });

test('📈 누적 손익: 일지에서 처음 채우고, 날짜가 바뀌어도 그대로 (앱 몫 자산이 맡긴 돈으로 안 돌아감)', async () => {
  S.save('journal', [tr('2026-12-18T01:00:00Z', 3000), tr('2026-12-19T01:00:00Z', -1000), tr('2026-12-19T02:00:00Z', 500, 'dry')]);
  const e = await engine('live');
  assert.deepEqual({ ...e.cumOf() }, { pnl: 2000, n: 2, win: 1, since: '2026-12-18T01:00:00Z' });
  e.st.day.realized = 2000; // 어제 실현
  const before = e.appEquity();
  assert.equal(before, 1e6 + 2000);
  e.st.day.date = '2000-01-01'; e.rollDay();
  assert.equal(e.st.day.realized, 0);
  assert.equal(e.appEquity(), before, '날짜가 바뀌어도 앱 몫 자산 그대로');
  assert.equal(e.equity(), 1e6, '매매 크기용 equity()는 예전 그대로 (맡긴 돈 + 오늘 손익)');
  assert.equal(e.cumOf('dry').pnl, 500, '모드별로 따로');
});

test('📈 거래가 끝나면 누적에 더함 (일지가 1000건에서 잘려도 누적은 안 줄어듦)', async () => {
  S.save('journal', []);
  const e = await engine('dry');
  e.broker = { sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  e.st.positions = [{ id: 'p1', market: 'KRW-XRP', name: 'x', qty: 10, entry: 1000, cost: 10000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 60e3, mode: 'dry', scalp: true }];
  await e.close(e.st.positions[0], 'target', 1100);
  const c = e.cumOf('dry');
  assert.equal(c.n, 1); assert.ok(c.pnl > 0 && c.win === 1, JSON.stringify(c));
  S.save('journal', []); // 일지가 지워져도
  assert.equal(e.cumOf('dry').n, 1);
});

test('💰 빗썸 실제 자산: 원화(묶인 것 포함) + 코인 전부 × 지금 가격, 폐지 코인 하나 때문에 전부 못 읽지 않음', async () => {
  const e = await engine('live');
  e.prices = { 'KRW-XRP': 1000 };
  e.st.positions = [{ id: 'x', market: 'KRW-XRP', mode: 'live', qty: 50, entry: 900, cost: 45000 }]; // 보유 감시 중인 코인은 가격이 최신이라 다시 안 물음
  const asked = [];
  e.api = {
    accounts: async () => [
      { currency: 'KRW', balance: '400000', locked: '100000', avg_buy_price: '0' },
      { currency: 'XRP', balance: '100', locked: '0', avg_buy_price: '900' },
      { currency: 'BTC', balance: '0.01', locked: '0', avg_buy_price: '90000000' },
      { currency: 'OLD', balance: '5', locked: '0', avg_buy_price: '200' },
      { currency: 'ZERO', balance: '0', locked: '0', avg_buy_price: '10' },
    ],
    ticker: async ms => { asked.push([].concat(ms).join(',')); const list = [].concat(ms); if (list.includes('KRW-OLD')) throw new Error('없는 마켓'); return list.map(market => ({ market, trade_price: '100000000' })); },
  };
  const a = await e.acctSnap(1e12);
  assert.deepEqual(asked, ['KRW-BTC,KRW-OLD', 'KRW-BTC', 'KRW-OLD'], '한꺼번에 실패하면 하나씩');
  assert.equal(a.krw, 500000);
  assert.equal(a.coin, 100 * 1000 + 0.01 * 1e8 + 5 * 200);
  assert.equal(a.total, 500000 + 100000 + 1000000 + 1000);
  assert.equal(a.est, 1, '가격을 못 읽은 코인은 평균 매수가로 (표시 *)');
  assert.equal(e.acctFresh(1e12 + 9 * 60e3), e.st.acct);
  assert.equal(e.acctFresh(1e12 + 11 * 60e3), null, '10분 넘게 못 읽으면 추정치로');
  e.cfg.mode = 'dry'; assert.equal(await e.acctSnap(), null); assert.equal(e.acctFresh(1e12), null);
});

test('📊 존버 비교: 예전 기준점도 기준 뒤 앱 거래 손익만 더함 (날짜·입출금에 안 흔들림)', async () => {
  S.save('journal', [tr('2026-12-10T00:00:00Z', 2000), tr('2026-12-12T00:00:00Z', 4000), tr('2026-12-13T00:00:00Z', 1000)]);
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 1002000, btc: 1e8, mode: 'live' });
  const e = await engine('live');
  assert.equal(e.hodlEq(), 1002000 + 5000);
  assert.equal(S.load('hodl', null).cum0, 2000, '기준 때 누적을 거꾸로 구해 저장');
  e.st.day.date = '2000-01-01'; e.rollDay();
  assert.equal(e.hodlEq(), 1002000 + 5000, '날짜가 바뀌어도 그대로');
  e.addCum(tr('2026-12-20T00:00:00Z', -3000));
  assert.equal(e.hodlEq(), 1002000 + 2000);
  const h = J.hodlCompare(e.hodlEq(), 1.1e8);
  assert.equal(h.eqNow, 1004000); assert.equal(h.hodl, Math.round(1002000 * 1.1));
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 900000, btc: 1e8, mode: 'dry' });
  e.cfg.mode = 'dry'; e.st.cash = 950000;
  assert.equal(e.hodlEq(), 950000, '가상은 가상 잔고 그대로');
  S.save('hodl', null);
});

// ── 리뷰에서 찾은 것들
const livePos = (o = {}) => ({ id: 'p1', market: 'KRW-XRP', name: 'x', qty: 100, entry: 1000, cost: 100000, stop: 990, initStop: 990, target: 1100, openedAt: Date.now() - 60e3, mode: 'live', scalp: true, ...o });
const fakeSell = fee => ({ sell: async (st, p, pr) => ({ proceeds: p.qty * pr * (1 - fee / 100), avg: pr, fee: 0, qty: p.qty }) });

test('📈 절반 먼저 판 손익: 나머지를 들고 있는 동안에도 앱 몫 자산에 들어감 (절반 팔자마자 자산이 줄던 문제)', async () => {
  S.save('journal', []);
  const e = await engine('live');
  e.broker = fakeSell(e.cfg.feePct);
  e.prices = { 'KRW-XRP': 1100 };
  e.st.positions = [livePos()];
  const before = e.appEquity();
  await e.close(e.st.positions[0], 'partial', 1100, 0.5);
  assert.equal(e.st.positions.length, 1, '절반 남음');
  assert.ok(e.st.positions[0].partPnl > 0);
  assert.ok(Math.abs(e.appEquity() - before) < 1, `${e.appEquity()} vs ${before}`);
  await e.close(e.st.positions[0], 'target', 1100);
  assert.equal(e.st.positions.length, 0);
  assert.ok(Math.abs(e.appEquity() - before) < 1, '다 팔고 누적에 들어가도 그대로 (두 번 안 셈)');
  assert.equal(e.cumOf().n, 1);
});

test('📈 누적은 일지보다 먼저 폰에 저장 (팔자마자 앱이 꺼져도 누적에서 안 빠짐)', async () => {
  S.save('journal', []);
  const e = await engine('live');
  e.broker = fakeSell(e.cfg.feePct);
  e.st.positions = [livePos()];
  e.save = () => {}; // close() 안의 다른 저장은 없다고 치고
  e.addCum({ at: '2026-12-20T00:00:00Z', mode: 'live', pnl: 700 });
  assert.equal(S.state().cum?.live?.pnl, 700);
});

test('📈 절반 판 뒤 나머지가 계좌에서 사라져도(앱 밖에서 팜) 앱이 판 절반 손익 + 나머지(지금 시세, 🧹 수동 정리)가 누적에 남음', async () => {
  S.save('journal', []);
  const e = await engine('live');
  e.st.positions = [livePos({ qty: 50, cost: 50000, partPnl: 4000, partialDone: true })];
  e.broker = { sell: async () => ({ proceeds: 0, avg: 1000, fee: 0, qty: 0, gone: true }) };
  await e.close(e.st.positions[0], 'trailstop', 1000);
  assert.equal(e.st.positions.length, 0);
  const pnl = Math.round(4000 + 50 * 1000 * (1 - 0.0004) - 50000);
  assert.equal(e.cumOf().pnl, pnl);
  assert.equal(J.trades().length, 1, 'v158: 일지에 수동 정리로 한 번');
  assert.equal(J.trades()[0].why, 'gone'); assert.equal(J.trades()[0].pnl, pnl);
});

test('📊 존버 기준점을 코인을 들고 있을 때 잡아도, 그 코인을 팔면 평가 손익을 두 번 세지 않음', async () => {
  S.save('journal', []);
  const e = await engine('live');
  e.broker = fakeSell(e.cfg.feePct);
  e.prices = { 'KRW-XRP': 1100 };
  e.st.positions = [livePos()];
  const h = e.hodlBase(1e8, '2026-12-20T00:00:00Z');
  S.save('hodl', h);
  assert.ok(h.op0 > 9000, JSON.stringify(h));
  assert.ok(Math.abs(e.hodlEq() - h.eq) < 2);
  await e.close(e.st.positions[0], 'target', 1100);
  assert.ok(Math.abs(e.hodlEq() - h.eq) < 2, `팔아도 자산 그대로: ${e.hodlEq()} vs ${h.eq}`);
  S.save('hodl', null);
});

test('📊 존버 기준점과 지금 모드가 다를 때: 가상 기준점은 가상 잔고, 실전 기준점엔 가상 코인 평가 손익을 안 섞음', async () => {
  S.save('journal', [tr('2026-12-12T00:00:00Z', 4000)]);
  const e = await engine('live');
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 900000, btc: 1e8, mode: 'dry' });
  e.st.cash = 950000; e.st.day.realized = 30000;
  assert.equal(e.hodlEq(), 950000, '실전 중에도 가상 기준점은 멈춰 둔 가상 잔고 (실전 오늘 손익 아님)');
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 1000000, btc: 1e8, mode: 'live' });
  e.cfg.mode = 'dry';
  e.prices = { 'KRW-XRP': 2000 };
  e.st.positions = [livePos({ mode: 'dry' })];
  assert.equal(e.hodlEq(), 1004000, '가상 모드에서 산 코인은 실전 기준점에 안 섞임');
  S.save('hodl', null);
});

test('🧹 가상 초기화: 실전 누적은 그대로 (일지가 1000건에서 잘렸어도), 가상 누적·가상 존버 기준점은 새로', async () => {
  S.save('journal', [tr('2026-12-12T00:00:00Z', 4000), tr('2026-12-12T01:00:00Z', 700, 'dry')]);
  const e = await engine('dry');
  e.st.cum = { live: { pnl: 123456, n: 1500, win: 800, since: '2026-01-01T00:00:00Z' } };
  assert.equal(e.cumOf('dry').pnl, 700);
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 900000, btc: 1e8, mode: 'dry' });
  e.resetDry();
  assert.equal(e.cumOf('live').pnl, 123456);
  assert.equal(e.cumOf('live').n, 1500);
  assert.equal(e.cumOf('dry').n, 0);
  assert.equal(S.load('hodl', null), null);
  S.save('hodl', { at: '2026-12-11T00:00:00Z', eq: 900000, btc: 1e8, mode: 'live', cum0: 0 });
  e.resetDry();
  assert.equal(S.load('hodl', null)?.mode, 'live', '실전 기준점은 안 지움');
  S.save('hodl', null);
});

test('💰 빗썸 자산: 앱이 예전에 팔고 멈춘 가격은 안 씀, 시세가 배열이 아니어도 하나씩 다시', async () => {
  const e = await engine('live');
  e.prices = { 'KRW-XRP': 500, 'KRW-BTC': 1.4e8 }; // XRP는 앱이 몇 시간 전에 팔고 난 뒤 멈춘 값
  const asked = [];
  e.api = {
    accounts: async () => [{ currency: 'KRW', balance: '1000' }, { currency: 'XRP', balance: '10', avg_buy_price: '800' }],
    ticker: async ms => { asked.push([].concat(ms).join(',')); return Array.isArray(ms) ? { error: 'x' } : [{ market: ms, trade_price: 3000 }]; },
  };
  const a = await e.acctSnap(1e12);
  assert.deepEqual(asked, ['KRW-XRP', 'KRW-XRP']);
  assert.equal(a.coin, 30000);
  assert.equal(a.est, undefined);
});
