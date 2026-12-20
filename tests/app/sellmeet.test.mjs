// 📡 지훈(보유 감시) 매도 회의 · 🗣 커뮤니티 심리
import test from 'node:test';
import assert from 'node:assert/strict';
import { SELL, softSignal, normalize, CHOICES } from '../../app/js/sellmeet.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { community, pickId, _reset } from '../../app/js/community.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const k1 = (o, c, v, t = Date.now()) => ({ candle_date_time_kst: kst(t), opening_price: o, trade_price: c, high_price: Math.max(o, c), low_price: Math.min(o, c), candle_acc_trade_price: v });

test('약한 신호: 거래대금 붙은 1분 급락 · 비트코인 급락 · 호가 쏠림 · 수익 반납', () => {
  const pos = { entry: 1000, stop: 993, target: 1012 };
  const calm = [k1(1000, 999, 1e6), ...Array(20).fill(k1(1000, 1000, 1e6))];
  assert.equal(softSignal({ pos, px: 1000, c1: calm }), null);
  const dump = [k1(1000, 994, 4e6), ...Array(20).fill(k1(1000, 1000, 1e6))];
  assert.match(softSignal({ pos, px: 994, c1: dump }), /급락 \(거래대금 평소의 4.0배\)/);
  const thin = [k1(1000, 994, 1e6), ...Array(20).fill(k1(1000, 1000, 1e6))];
  assert.equal(softSignal({ pos, px: 994, c1: thin }), null, '거래대금 없는 출렁임은 무시');
  const now = Date.now();
  assert.match(softSignal({ pos, px: 1000, btcHist: [[now - 5 * 60e3, 1e8], [now, 0.992e8]], now }), /비트코인 5분 사이 -0.80%/);
  assert.match(softSignal({ pos, px: 1000, book: { imbalance: -0.6 } }), /호가가 매도 쪽/);
  assert.match(softSignal({ pos: { ...pos, maxPx: 1008 }, px: 1003 }), /수익 절반 넘게 반납/);
  assert.equal(softSignal({ pos: { ...pos, maxPx: 1008 }, px: 1006 }), null);
});

test('회의 결정은 위험을 줄이는 쪽으로만', () => {
  const pos = { entry: 1000, stop: 995, target: 1012 };
  assert.deepEqual(normalize({ decision: 'SELL_ALL' }, 'target', pos, 1013), { act: 'sell' });
  assert.equal(normalize({ decision: 'HOLD' }, 'target', pos, 1013).act, 'sell', '목표가에서 고를 수 없는 결정 → 규칙대로 팜');
  assert.equal(normalize(null, 'scalptime', pos, 1001).act, 'sell', '회의 실패 → 규칙대로');
  assert.equal(normalize(null, '호가 쏠림', pos, 1001).act, 'hold', '약한 신호 회의 실패 → 그대로');
  const run = normalize({ decision: 'LET_RUN', stop_price: 0 }, 'target', pos, 1013);
  assert.equal(run.act, 'run'); assert.ok(Math.abs(run.stop - 1012 * 0.997) < 1e-6);
  assert.equal(normalize({ decision: 'LET_RUN' }, 'target', pos, 1009).act, 'sell', '잠글 손절선이 현재가보다 높으면 팜');
  assert.deepEqual(normalize({ decision: 'RAISE_STOP', stop_price: 999 }, '급락', pos, 1004), { act: 'stop', stop: 999 });
  assert.equal(normalize({ decision: 'RAISE_STOP', stop_price: 990 }, '급락', pos, 1004).act, 'hold', '손절선 내리기 금지');
  assert.equal(normalize({ decision: 'RAISE_STOP', stop_price: 1005 }, '급락', pos, 1004).act, 'hold', '현재가 위 손절선 금지');
  const more = normalize({ decision: 'HOLD_MORE' }, 'scalptime', pos, 1001);
  assert.equal(more.act, 'more'); assert.ok(Math.abs(more.stop - 1001 * 0.995) < 1e-6);
  assert.equal(normalize({ decision: 'HOLD_MORE' }, 'scalptime', { ...pos, extendUntil: 1 }, 1001).act, 'sell', '5분 더 보기는 한 번만');
  assert.deepEqual(CHOICES.soft[0], 'HOLD');
});

// 엔진 매도 회의
async function engine(px, script) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], moves = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : k === 'sellMeet' ? on => moves.push(on) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, sellMeet: true, aiDailyBudgetKRW: 10000 });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = Date.now();
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : px, trade_timestamp: Date.now() })),
    candles: async () => Array(21).fill(k1(px, px, 1e6)), orderbook: async () => [], warnings: async () => [],
  };
  e.broker = { sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  const calls = [];
  e.llm = { ready: true, ask: async q => {
    if (!['BLITZ', 'GUARD', 'WATCH'].includes(q.who)) return { json: null, text: '' };
    calls.push(q.who); calls.fast = q.noThink && q.maxTokens <= 1000 && q.schema.properties.neut && q.schema.properties.aggr && q.schema.properties.guard;
    const j = script.shift(); if (j === 'hang') return new Promise(() => {});
    return { json: { aggr: '태오 의견', neut: '서진 의견', guard: '민호 의견', ...j } };
  } };
  return { e, said, calls, moves };
}
const pos = o => ({ id: 'p' + Math.random(), market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 10 * 60e3, mode: 'dry', scalp: true, ...o });

test('목표가 도달 → 셋이 회의 → 더 들고 가기 (번 돈 잠금)', async () => {
  const { e, said, calls, moves } = await engine(1013, [{ decision: 'LET_RUN', stop_price: 0, summary: '힘이 남았어요' }]);
  const p = pos(); e.st.positions = [p];
  const a = await e.sellMeeting(p, 'target', 1013);
  assert.equal(a.act, 'run');
  assert.deepEqual([...calls], ['WATCH'], 'AI 한 번 호출로 셋의 의견 + 결정');
  assert.ok(calls.fast, '생각 끔 · 짧은 답');
  assert.ok(said.includes('AGGR: 태오 의견') && said.includes('NEUT: 서진 의견') && said.includes('CONS: 민호 의견'));
  assert.ok(!said.some(t => t.startsWith('BLITZ:')), '성안은 매도 회의에 안 감');
  assert.deepEqual(moves, [true, false]);
  assert.equal(p.ran, true); assert.ok(p.stop > 1008 && p.stop < 1013);
  assert.equal(e.st.positions.length, 1);
  assert.ok(said.some(t => t.startsWith('WATCH: 📡')));
  // 더 들고 간 뒤엔 목표가로 다시 회의하지 않고 추적
  const { checkExit } = await import('../../app/js/risk.js');
  assert.notEqual(checkExit(p, 1015, { phase: 'trade' }, e.cfg), 'target');
  assert.equal(checkExit(p, 1008, { phase: 'trade' }, e.cfg), 'stop');
  assert.equal(S.load('sellmeets', []).at(-1).act, 'run');
});

test('20분 점검 미달 → 회의에서 전부 팔기 / 같은 신호는 두 번 회의하지 않음', async () => {
  const { e, calls } = await engine(1001, [{ decision: 'HOLD_MORE', stop_price: 0, summary: '5분만' }]);
  const p = pos({ openedAt: Date.now() - 21 * 60e3 }); e.st.positions = [p];
  assert.equal((await e.sellMeeting(p, 'scalptime', 1001)).act, 'more');
  assert.ok(p.extendUntil > Date.now());
  const n = calls.length;
  await e.sellMeeting(p, 'scalptime', 1001); // 5분 뒤에도 미달 → 회의 없이 규칙대로
  assert.equal(calls.length, n);
  assert.equal(e.st.positions.length, 0);
  assert.equal(J.trades().at(-1).why, 'scalptime');
});

test('회의가 너무 길면 규칙대로 / 매도 회의를 끄면 규칙대로 / 손절은 회의 없이 즉시', async () => {
  const old = SELL.timeoutMs; SELL.timeoutMs = 50;
  try {
    const { e, said } = await engine(1013, ['hang']);
    const p = pos(); e.st.positions = [p];
    await e.sellMeeting(p, 'target', 1013);
    assert.equal(e.st.positions.length, 0);
    assert.equal(J.trades().at(-1).why, 'target');
    assert.ok(said.some(t => t.includes('회의가 안 됐어요')));
  } finally { SELL.timeoutMs = old; }
  const b = await engine(1013, []);
  b.e.cfg.sellMeet = false;
  const q = pos(); b.e.st.positions = [q];
  await b.e.sellMeeting(q, 'target', 1013);
  assert.equal(b.calls.length, 0); assert.equal(b.e.st.positions.length, 0);
  const c = await engine(990, []);
  c.e.st.positions = [pos()];
  await c.e.tick();
  assert.equal(c.calls.length, 0);
  assert.equal(c.e.st.positions.length, 0);
  assert.equal(J.trades().at(-1).why, 'stop');
  assert.ok(c.said.some(t => t.includes('회의 없이 바로')));
});

test('약한 신호 회의: 절반 팔기 → 나머지는 본전 위 손절선', async () => {
  const { e } = await engine(1006, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const p = pos({ qty: 100, cost: 100000 }); e.st.positions = [p];
  const a = await e.sellMeeting(p, '호가가 매도 쪽으로 크게 쏠림', 1006);
  assert.equal(a.act, 'half');
  assert.equal(e.st.positions.length, 1);
  assert.equal(p.qty, 50); assert.equal(p.halfDone, true);
  assert.ok(p.stop >= 1000 * 1.0018, String(p.stop));
});

test('매도 회의 채점: 판 뒤 떨어졌으면 잘함, 들고 간 뒤 올랐으면 잘함', async () => {
  const at = Date.now() - 25 * 60e3, t20 = Date.parse(new Date(at).toISOString()) + 20 * 60e3;
  S.save('sellmeets', [
    { at: new Date(at).toISOString(), market: 'KRW-AAA', name: '에이', act: 'sell', px: 1000, ret20: null, good: null },
    { at: new Date(at).toISOString(), market: 'KRW-BBB', name: '비비', act: 'run', px: 1000, ret20: null, good: null },
  ]);
  const api = { candles: async m => [k1(0, m === 'KRW-AAA' ? 990 : 1010, 1, t20 - 30e3)] };
  assert.equal(await J.scoreSellMeets(api), 2);
  const ms = J.sellMeets();
  assert.equal(ms[0].good, true); assert.equal(ms[0].ret20, -1);
  assert.equal(ms[1].good, true);
  const st = J.sellMeetStats();
  assert.equal(st.all.good, 100); assert.equal(st.sold.n, 1); assert.equal(st.kept.n, 1);
});

test('커뮤니티 심리: 공포·탐욕 · 인기 검색 · 코인 투표, 못 받으면 모름', async () => {
  _reset();
  const urls = [];
  const fetchImpl = async u => {
    urls.push(u);
    const J = o => ({ ok: true, json: async () => o });
    if (u.includes('alternative.me')) return J({ data: [{ value: '72', value_classification: 'Greed' }, { value: '65' }] });
    if (u.includes('/search/trending')) return J({ coins: [{ item: { id: 'ripple', symbol: 'xrp', name: 'XRP' } }] });
    if (u.includes('/search?query=XRP')) return J({ coins: [{ id: 'fake-xrp', symbol: 'XRP', name: 'Fake', market_cap_rank: 900 }, { id: 'ripple', symbol: 'XRP', name: 'XRP', market_cap_rank: 4 }] });
    if (u.includes('/coins/ripple')) return J({ sentiment_votes_up_percentage: 81.234, sentiment_votes_down_percentage: 18.766, watchlist_portfolio_users: 12345 });
    return { ok: false, status: 404 };
  };
  const cm = await community([{ market: 'KRW-XRP', name: '엑스알피', en: 'XRP' }, { market: 'KRW-ZZZ', name: '지지', en: 'Zed' }], { fetchImpl });
  assert.equal(cm.ok, true);
  assert.deepEqual(cm.fearGreed, { value: 72, label: 'Greed', yesterday: 65 });
  assert.deepEqual(cm.trendingTop, ['XRP']);
  assert.deepEqual(cm.coins['KRW-XRP'], { trendingRank: 1, votes: { upPct: 81.2, downPct: 18.8, watchlist: 12345 } });
  assert.equal(cm.coins['KRW-ZZZ'].votes, null);
  assert.equal(pickId([{ id: 'a', symbol: 'ABC', name: 'Alpha', market_cap_rank: 50 }, { id: 'b', symbol: 'abc', name: 'Beta', market_cap_rank: 5 }], 'ABC', 'Alpha'), 'a');
  assert.equal(pickId([{ id: 'a', symbol: 'ABC', name: 'Alpha', market_cap_rank: 50 }, { id: 'b', symbol: 'abc', name: 'Beta', market_cap_rank: 5 }], 'ABC'), 'b');
  // 두 번째는 캐시 (요청 안 늘어남)
  const n = urls.length;
  await community([{ market: 'KRW-XRP', name: '엑스알피', en: 'XRP' }], { fetchImpl });
  assert.equal(urls.length, n);
  _reset();
  const bad = await community([{ market: 'KRW-XRP', name: '엑스알피' }], { fetchImpl: async () => { throw new Error('막힘'); } });
  assert.equal(bad.ok, false); assert.ok(bad.errors.length >= 2);
});

test('📋 지훈 말풍선 상세: 보유·매도 이유와 숫자를 적음 (회의 의견 · 규칙 매도)', async () => {
  const notes = {};
  const mk = async () => { const r = await engine(1013, [{ decision: 'LET_RUN', stop_price: 0, summary: '힘이 남았어요' }]); r.e.ui = new Proxy({}, { get: (_, k) => k === 'note' ? (a, n) => { notes[a] = n; } : () => {} }); return r; };
  const { e } = await mk();
  const p = pos(); e.st.positions = [p];
  await e.sellMeeting(p, 'target', 1013);
  const flat = n => n.sections.flatMap(s => [s.h, ...s.items.map(i => `${i.t} ${i.body || ''}`)]).join('\n');
  let t = flat(notes.WATCH);
  assert.match(t, /더 들고 감/); assert.match(t, /목표가\(1,012원\) 도달/); assert.match(t, /태오 \(더 들고 갈 이유\) 태오 의견/);
  assert.match(t, /산 가격 1,000원 → 지금 1,013원 \(\+1.3%\)/);
  // 규칙 손절: 회의 없이 바로 판 이유
  const q = pos({ stop: 995 }); e.st.positions.push(q);
  await e.close(q, 'stop', 994);
  t = flat(notes.WATCH);
  assert.match(t, /이유: 손절/); assert.match(t, /지금 994원이 손절선 995원 이하로 내려옴/);
});

// ✂ 목표가·20분 점검에서 '절반 팔기': 나머지 절반은 정말 들고 감 (예전엔 5초 뒤 같은 신호로 나머지까지 팔림)
const sellLog = e => { const xs = [], s0 = e.broker.sell; e.broker.sell = async (st, p, pr, why) => { xs.push([p.qty, why]); return s0(st, p, pr); }; return xs; };
test('목표가에서 절반 팔기 → 나머지는 더 들고 가기(번 돈 잠금·추적)와 같게, 같은 신호로 또 팔지 않음', async () => {
  const { e, calls, said } = await engine(1013, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const sells = sellLog(e);
  const p = pos(); e.st.positions = [p];
  assert.equal((await e.sellMeeting(p, 'target', 1013)).act, 'half');
  assert.equal(p.qty, 50); assert.equal(p.ran, true); assert.equal(p.checked, true); assert.equal(p.trailPct, SELL.runTrailPct);
  assert.ok(p.stop >= 1012 * (1 - SELL.runLockPct / 100) - 1e-9 && p.stop < 1013, String(p.stop));
  assert.ok(said.some(t => /절반 팔았습니다.*나머지는 더 들고 갑니다/.test(t)));
  assert.equal(p.halfSig, undefined);
  const n = calls.length;
  await e.tick(); await e.tick(); // 가격은 그대로 목표가 위
  assert.equal(calls.length, n, '같은 신호로 회의를 또 열지 않음');
  assert.deepEqual(sells, [[50, 'meethalf']], '나머지는 안 팜');
  assert.equal(e.st.positions.length, 1);
  assert.equal(S.load('sellmeets', []).at(-1).act, 'half');
  // 잠근 손절선 아래로 → 나머지 정리. 기록은 '매도 회의 절반' (부검이 회의 거래로 셈), 실제 마지막 이유는 restWhy
  e.api.ticker = async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : 1008, trade_timestamp: Date.now() }));
  await e.tick();
  assert.equal(e.st.positions.length, 0);
  const t = J.trades().at(-1);
  assert.equal(t.why, 'meethalf'); assert.equal(t.restWhy, 'trailstop');
  assert.ok(t.pnl > 0, '절반 익절 + 잠근 손절선이라 이익');
});

test('20분 점검에서 절반 팔기 → 나머지는 5분 더 보기와 같게 (손절선 올림, 점검 통과 아님), 5분 뒤에도 미달이면 규칙대로', async () => {
  const { e, calls } = await engine(999, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const sells = sellLog(e);
  const p = pos({ openedAt: Date.now() - 21 * 60e3 }); e.st.positions = [p];
  assert.equal((await e.sellMeeting(p, 'scalptime', 999)).act, 'half');
  assert.equal(p.qty, 50); assert.ok(p.extendUntil > Date.now()); assert.ok(!p.checked); assert.ok(!p.ran);
  assert.ok(Math.abs(p.stop - 999 * (1 - SELL.moreStopPct / 100)) < 1e-6, String(p.stop));
  const n = calls.length;
  await e.tick();
  assert.equal(calls.length, n); assert.deepEqual(sells, [[50, 'meethalf']]); assert.equal(e.st.positions.length, 1);
  p.extendUntil = Date.now() - 1; // 5분 지남, 아직 손실 → 같은 신호는 회의 없이 규칙대로
  await e.tick(); await new Promise(r => setTimeout(r, 30)); // 매도 회의 경로는 점검을 안 막고 따로 돎
  assert.equal(calls.length, n);
  assert.equal(e.st.positions.length, 0);
  assert.deepEqual(sells.map(s => s[0]), [50, 50]);
  const t = J.trades().at(-1);
  assert.equal(t.why, 'meethalf'); assert.equal(t.restWhy, 'scalptime');
  assert.ok(t.pct < 0, '손실 회의 거래로 부검에 잡힘');
});

test('목표가 절반 팔기인데 그사이 값이 잠글 손절선 아래로 → 나머지도 다음 점검에 팖 / 약한 신호 절반은 그대로', async () => {
  const { e } = await engine(1013, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const sells = sellLog(e);
  const p = pos(); e.st.positions = [p];
  e.prices['KRW-XRP'] = 1009.5; // 회의 끝났을 때 값 (잠글 손절선 1008.96 ≥ 현재가 −0.1%)
  assert.equal((await e.sellMeeting(p, 'target', 1013)).act, 'half');
  assert.equal(p.qty, 50); assert.ok(p.sellAgain && p.sellAgain.why === 'meethalf');
  await e.tick();
  assert.equal(e.st.positions.length, 0);
  assert.deepEqual(sells, [[50, 'meethalf'], [50, 'meethalf']]);
  assert.equal(J.trades().at(-1).why, 'meethalf');
  // 약한 신호 절반은 예전처럼 본전 위 손절선만 (목표가·시간 계획 안 붙음)
  const b = await engine(1006, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const q = pos(); b.e.st.positions = [q];
  await b.e.sellMeeting(q, '호가가 매도 쪽으로 크게 쏠림', 1006);
  assert.equal(q.qty, 50); assert.ok(!q.ran && !q.extendUntil && !q.sellAgain);
});
