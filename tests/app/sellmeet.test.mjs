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

// ── v154: 🔁 같은 약한 신호 반복 생략 · 🔬 손실 중 부검 규칙이면 AI 안 부름 · 📏 실제 경로 채점
import { softSig, softRepeat, holdAlt, keptTooLong, sellTooEarly } from '../../app/js/sellmeet.js';
test('🔁 약한 신호 종류 코드 · 반복 판단 (같은 종류·가격 그대로·손절선 그대로만 생략, 더 센 신호면 다시)', () => {
  const p0 = { entry: 1000, stop: 993, initStop: 993, target: 1012 };
  assert.deepEqual(softSig({ pos: { ...p0, maxPx: 1008 }, px: 1003 }).type, 'giveback');
  assert.equal(softSig({ pos: p0, px: 1000, book: { imbalance: -0.6 } }).type, 'book');
  assert.equal(softSig({ pos: p0, px: 994, c1: [k1(1000, 994, 4e6), ...Array(20).fill(k1(1000, 1000, 1e6))] }).type, 'dump');
  assert.equal(softSig({ pos: p0, px: 1000, upDrop: { up1m: -0.8, bt1m: 0 } }).type, 'lead');
  assert.equal(softSig({ pos: p0, px: 1000 }), null);
  const p = { ...p0, soft: { type: 'giveback', px: 1003, stop: 993, act: 'hold' } }; // 처음 손절 0.7% → 생략 범위 max(0.15%, 0.175%)
  assert.equal(softRepeat(p, 'giveback', 1004.5), true);
  assert.equal(softRepeat(p, 'book', 1003), true, '호가 쏠림↔수익 반납은 같은 약한 신호');
  assert.equal(softRepeat(p, 'dump', 1003), false, '더 센 신호면 다시 회의');
  assert.equal(softRepeat(p, 'giveback', 1001), false, '가격이 0.175% 넘게 움직이면 다시');
  assert.equal(softRepeat({ ...p, stop: 995 }, 'giveback', 1003), false, '손절선이 바뀌면 다시');
  assert.equal(softRepeat(p, 'giveback', 1003, true), false, '손실 부검 규칙 상황이 바뀌면 다시');
  const d = { ...p0, soft: { type: 'dump', px: 1003, stop: 993 } };
  assert.equal(softRepeat(d, 'book', 1003), true, '더 약한 신호는 생략');
  assert.equal(softRepeat(d, 'btc', 1003), false, '다른 강한 신호는 다시');
  assert.equal(softRepeat({ ...p0, initStop: 980, soft: d.soft }, 'dump', 1007.5), true, '처음 손절 2% → 범위 0.5%');
});

test('🔁 같은 약한 신호가 반복되면 AI 회의 안 엶 (횟수만 셈) · 더 센 신호 · 가격 변화 · 손절선 변화면 다시 회의', async () => {
  const { e, calls } = await engine(1003, Array(10).fill({ decision: 'HOLD', stop_price: 0, summary: '속임수' }));
  Object.assign(e.cfg, { upbit: false, binance: false });
  const p = pos({ maxPx: 1008 }); e.st.positions = [p];
  const watch = async px => { p.lastMeet = 0; p.softAt = 0; return e.softWatch(p, px); };
  const rows = () => S.load('sellmeets', []).filter(m => m.pid === p.id);
  const sk0 = J.sellSkips().rep;
  assert.match(await watch(1003), /수익 절반 넘게 반납/);
  assert.equal(calls.length, 1);
  assert.deepEqual([p.soft.type, p.soft.px, p.soft.act], ['giveback', 1003, 'hold']);
  for (let i = 0; i < 6; i++) await watch(i % 2 ? 1003.5 : 1002.6);
  assert.equal(calls.length, 1, '반복 6번은 AI 0원');
  assert.equal(J.sellSkips().rep - sk0, 6); assert.equal(p.soft.n, 6);
  assert.equal(rows().length, 1, '생략한 건 매도 회의 기록에 안 남김 (채점 대상 아님)');
  assert.ok(Date.now() - p.lastMeet < 5e3, '생략도 회의 간격(3분)은 지킴');
  // 더 센 신호(거래대금 붙은 1분 급락) → 다시 회의
  const c0 = e.api.candles;
  e.api.candles = async () => [k1(1009, 1003, 4e6), ...Array(20).fill(k1(1003, 1003, 1e6))];
  await watch(1003);
  assert.equal(calls.length, 2); assert.equal(p.soft.type, 'dump');
  e.api.candles = c0;
  await watch(1003); // 급락 뒤 같은 값의 수익 반납(더 약함) → 생략
  assert.equal(calls.length, 2);
  await watch(1001); // 더 내려감 (0.2% > 0.175%) → 다시
  assert.equal(calls.length, 3);
  p.stop = 995; await watch(1001); // 손절선이 바뀜 → 다시
  assert.equal(calls.length, 4);
  assert.equal(rows().length, 4);
  assert.equal(e.st.positions.length, 1);
});

test('🔁 판 결정 · 회의 실패 뒤엔 반복 생략 안 함 (같은 판 결정을 코드가 되풀이하지 않음)', async () => {
  const { e, calls } = await engine(1006, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }, { decision: 'HOLD', stop_price: 0, summary: '그대로' }]);
  Object.assign(e.cfg, { upbit: false, binance: false });
  const sells = sellLog(e);
  const p = pos({ maxPx: 1013, qty: 100, cost: 100000 }); e.st.positions = [p];
  const watch = async px => { p.lastMeet = 0; p.softAt = 0; return e.softWatch(p, px); };
  await watch(1006);
  assert.equal(calls.length, 1); assert.equal(p.qty, 50); assert.equal(p.soft, undefined);
  p.stop = 993; await watch(1006); // 손절선까지 예전과 같아도 기억이 없으니 회의 (코드가 또 절반 팔지 않음)
  assert.equal(calls.length, 2); assert.deepEqual(sells.map(s => s[0]), [50]);
  assert.equal(p.soft.act, 'hold');
  // 회의 실패(시간 초과)는 기억 안 함 → 새 신호(더 셈)면 다음에 다시 회의
  const old = SELL.timeoutMs; SELL.timeoutMs = 50;
  try {
    const b = await engine(1006, ['hang', { decision: 'HOLD', stop_price: 0, summary: '그대로' }]);
    Object.assign(b.e.cfg, { upbit: false, binance: false });
    const q = pos({ maxPx: 1013 }); b.e.st.positions = [q];
    q.lastMeet = 0; q.softAt = 0; await b.e.softWatch(q, 1006);
    assert.equal(b.calls.length, 1); assert.equal(q.soft, undefined); assert.equal(b.e.st.positions.length, 1);
    q.lastMeet = 0; q.softAt = 0; await b.e.softWatch(q, 1006);
    assert.equal(b.calls.length, 2, '실패한 회의는 생략 기준이 안 됨');
  } finally { SELL.timeoutMs = old; }
});

test('🔬 손실 중 약한 신호 + 부검 규칙(noMeetLoss): AI 0번, 코드가 그대로 (code 행은 채점·성적에서 뺌) · 목표가·20분 점검은 그대로 회의', async () => {
  S.save('autRules', { active: ['noMeetLoss'] });
  try {
    const { e, calls, said } = await engine(998, [{ decision: 'SELL_ALL', stop_price: 0, summary: '정리' }]);
    Object.assign(e.cfg, { upbit: false, binance: false });
    const p = pos({ maxPx: 1008 }); e.st.positions = [p];
    const n0 = J.sellMeetStats().n, c0 = J.sellSkips().code, r0 = J.sellSkips().rep;
    assert.match(await e.softWatch(p, 998), /수익 절반 넘게 반납/);
    assert.equal(calls.length, 0, 'AI 안 부름');
    assert.equal(e.st.positions.length, 1); assert.equal(p.stop, 993, '손절선도 그대로 (손절·시간 규칙에 맡김)');
    const row = S.load('sellmeets', []).at(-1);
    assert.deepEqual([row.pid, row.code, row.act, row.decision], [p.id, 1, 'hold', null]);
    assert.ok(p.nml && p.nml.px === 998, '부검 비교값(회의대로 팔았다면)은 계속 남김');
    assert.equal(J.sellSkips().code - c0, 1);
    assert.equal(J.sellMeetStats().n, n0, '성적에서 뺌');
    assert.ok(said.some(t => t.includes('부검 규칙대로 회의 없이 그대로')));
    // 같은 신호 반복 → 기록도 안 늘고 AI도 0번
    const len = S.load('sellmeets', []).length;
    p.lastMeet = 0; p.softAt = 0; await e.softWatch(p, 998.4);
    assert.equal(calls.length, 0); assert.equal(S.load('sellmeets', []).length, len); assert.equal(J.sellSkips().rep - r0, 1);
    // 채점도 안 함
    const old = new Date(Date.now() - 30 * 60e3).toISOString();
    S.save('sellmeets', S.load('sellmeets', []).map(m => m.code ? { ...m, at: old } : m));
    await J.scoreSellMeets({ candles: async () => [k1(998, 1010, 1, Date.now() - 10 * 60e3)] }, Date.now(), e.cfg);
    assert.ok(S.load('sellmeets', []).filter(m => m.code).every(m => m.good == null && m.ret20 == null && m.rp === undefined));
    // 강한 신호(20분 점검)는 그대로 회의 → 판 거래에 pid · 부검 비교값
    await e.sellMeeting(p, 'scalptime', 998);
    assert.equal(calls.length, 1); assert.equal(e.st.positions.length, 0);
    const t = J.trades().at(-1);
    assert.equal(t.pid, p.id); assert.equal(t.nml.px, 998);
    // 부검 끄면 손실 중이어도 회의
    const b = await engine(998, [{ decision: 'HOLD', stop_price: 0, summary: '그대로' }]);
    Object.assign(b.e.cfg, { upbit: false, binance: false, autopsy: false });
    const q = pos({ maxPx: 1008 }); b.e.st.positions = [q];
    await b.e.softWatch(q, 998);
    assert.equal(b.calls.length, 1);
  } finally { S.save('autRules', { active: [] }); }
});

test('📏 매도 회의 기록에 포지션 id · 판 결정엔 안 팔았다면 걸었을 규칙(alt) · 거래에도 pid와 나눠 판 값', async () => {
  const { e } = await engine(1013, [{ decision: 'SELL_ALL', stop_price: 0, summary: '익절' }]);
  const p = pos(); e.st.positions = [p];
  await e.sellMeeting(p, 'target', 1013);
  const row = S.load('sellmeets', []).at(-1);
  assert.equal(row.pid, p.id); assert.equal(row.act, 'sell');
  assert.ok(row.alt.from.noTarget && row.alt.from.checked && row.alt.from.trail === SELL.runTrailPct, '목표가에서 안 팔았다면 = 더 들고 가기 (번 돈 잠금·추적)');
  assert.ok(Math.abs(row.alt.from.stop - 1012 * 0.997) < 1e-3); assert.equal(row.alt.e, 1000);
  assert.equal(J.trades().at(-1).pid, p.id);
  // 절반 팔고 나머지 → 거래에 나눠 판 값(outs)
  const b = await engine(1013, [{ decision: 'SELL_HALF', stop_price: 0, summary: '반만' }]);
  const q = pos(); b.e.st.positions = [q];
  await b.e.sellMeeting(q, 'target', 1013);
  assert.equal(S.load('sellmeets', []).at(-1).alt.from.noTarget, true);
  await b.e.close(q, 'trailstop', 1009);
  const t = J.trades().at(-1);
  assert.equal(t.pid, q.id); assert.deepEqual(t.outs.map(o => [o[1], o[2]]), [[1013, 50], [1009, 50]]);
  // 약한 신호 '그대로'(스캘핑 아님)는 alt 없음, 들고 간 결정은 alt 필요 없음
  assert.equal(holdAlt('호가가 매도 쪽으로 크게 쏠림', { ...pos(), scalp: false }, 1003), null);
  assert.equal(holdAlt('scalptime', { ...pos(), extendUntil: 1 }, 999), null, '이미 5분 더 봤으면 들고 갈 수 없었음');
});

const kb = (t, o, h, l, c) => ({ candle_date_time_kst: kst(t), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_price: 1e6 });
test('📏 실제 경로 채점: 들고 간 결정은 실제로 판 값, 판 결정은 규칙대로 들고 갔다면 (20분 뒤 가격과 반대여도), 막힌 결정은 원래 뜻으로', async () => {
  const T = Math.floor((Date.now() - 40 * 60e3) / 60e3) * 60e3 + 20e3, S0 = T + 40e3, at = new Date(T).toISOString(); // 회의는 분 중간, 재시뮬은 다음 분봉부터
  const ser = f => Array.from({ length: 45 }, (_, i) => kb(S0 + (i - 5) * 60e3, ...f(i - 5))).reverse(); // 빗썸처럼 최신 먼저 · i=0 이 회의 뒤 첫 분봉
  // 목표가에서 판 코인: 회의 뒤 1025까지 오른 뒤 밀림 → 안 팔았으면 추적 손절 1025×0.997 = 1021.925 (20분 뒤엔 1005라 예전 규칙으론 '잘 판 것')
  //  회의가 있던 분봉(i=-1)의 저가 1005는 회의 전 값이라 안 봄
  const sellBars = ser(i => i === -1 ? [1013, 1014, 1005, 1013] : i < 0 ? [1013, 1013, 1013, 1013] : i === 0 ? [1013, 1018, 1012, 1017] : i === 1 ? [1017, 1025, 1020, 1024] : i === 2 ? [1024, 1024, 1021, 1021.5] : [1005, 1006, 1004, 1005]);
  const flat = v => ser(() => [v, v, v, v]);
  const api = { candles: async m => ({ 'KRW-SELL': sellBars, 'KRW-KEEP': flat(1020), 'KRW-WEAK': flat(1004), 'KRW-WAIT': flat(1003) })[m] || [] };
  const posT = { scalp: true, entry: 1000, initStop: 993, stop: 1008.964, target: 1012, openedAt: T - 10 * 60e3 };
  const alt = holdAlt('target', posT, 1013, 0.18, T);
  S.save('sellmeets', [
    { at, market: 'KRW-SELL', name: '판코인', pid: 'P1', sig: 'target', act: 'sell', px: 1013, alt, ret20: null, good: null },
    { at, market: 'KRW-SELL', name: '판코인', pid: 'P1b', sig: 'target', act: 'sell', want: 'run', px: 1013, alt, ret20: null, good: null }, // 🏃 채점 나빠 코드가 판 '더 들고 가기'
    { at, market: 'KRW-KEEP', name: '든코인', pid: 'P2', sig: 'target', act: 'run', px: 1013, ret20: null, good: null },
    { at, market: 'KRW-WEAK', name: '막힌코인', pid: 'P3', sig: 'soft', act: 'stop', want: 'sell', px: 1003, ret20: null, good: null }, // 🧷 약한 신호 팔기를 코드가 막음
    { at, market: 'KRW-WAIT', name: '보유중', pid: 'P4', sig: 'soft', act: 'hold', px: 1003, ret20: null, good: null },
    { at, market: 'KRW-WAIT', name: '보유중', pid: 'P5', sig: 'soft', act: 'hold', code: 1, px: 1003, ret20: null, good: null },
    { at, market: 'KRW-KEEP', name: '예전', sig: 'soft', act: 'hold', px: 1013, ret20: null, good: null }, // pid 없음 → 예전 규칙
  ]);
  S.save('journal', [
    { at: new Date(T + 6 * 60e3).toISOString(), pid: 'P2', market: 'KRW-KEEP', entry: 1000, exit: 1009.9, pct: 0.8 }, // 더 들고 간 뒤 추적 손절
    { at: new Date(T + 30 * 60e3).toISOString(), pid: 'P3', market: 'KRW-WEAK', entry: 1000, exit: 995, pct: -0.6 },
  ]);
  const cfg = { slippagePct: 0.05 };
  await J.scoreSellMeets(api, Date.now(), cfg);
  let ms = J.sellMeets(), by = id => ms.find(m => m.pid === id);
  // 판 결정: 20분 뒤 1005 (−0.79%)인데 안 팔았으면 1021.925 → rp +0.88 → 잘못 판 것
  assert.equal(by('P1').ret20, -0.79); assert.equal(by('P1').rp, 0.88); assert.equal(by('P1').good, false); assert.equal(by('P1').altWhy, 'trailstop');
  // 더 들고 가기 (실제로 들고 감): 20분 뒤 1020이지만 실제로는 1009.9에 팔림 → 회의 가격(체결 밀림 뺀 1012.49)보다 낮음 → 잘못 들고 간 것
  assert.equal(by('P2').ret20, 0.69); assert.equal(by('P2').rp, -0.26); assert.equal(by('P2').good, false);
  // 막힌 팔기: 들고 갔더니 995 → 팔려던 뜻이 맞았음
  assert.equal(by('P3').rp, -0.75); assert.equal(by('P3').good, true);
  // 아직 안 끝난 포지션: 기다림 (20분 뒤 가격만)
  assert.equal(by('P4').ret20, 0); assert.equal(by('P4').good, null); assert.equal(by('P4').rp, undefined);
  assert.equal(by('P5').ret20, null, '코드 행은 채점 안 함');
  assert.equal(ms.at(-1).good, true, 'pid 없는 예전 회의는 20분 뒤 가격');
  let st = J.sellMeetStats();
  assert.equal(st.n, 6); assert.equal(st.scored, 5); assert.equal(st.real, 4);
  assert.deepEqual([st.sold.n, st.sold.good], [2, 50], '판 결정 = 실제로 판 것 + 코드가 막은 팔기 (코드가 판 더 들고 가기는 아님)');
  assert.deepEqual([st.ran.n, st.ran.good, st.ran.avg], [2, 50, 0.31], '더 들고 가기: 코드가 팔았으면 재시뮬(+0.88), 실제로 들고 갔으면 판 값(−0.26)');
  assert.equal(st.kept.n, 3);
  // 나중에 끝난 포지션: 들고 간 뒤 나눠 판 값 평균 (회의 전 판 건 뺌) → 1005 vs 1003 → 잘 들고 감
  S.save('journal', [...J.trades(), { at: new Date(T + 15 * 60e3).toISOString(), pid: 'P4', market: 'KRW-WAIT', entry: 1000, exit: 1000, pct: 0.3, outs: [[T - 5 * 60e3, 990, 30], [T + 2 * 60e3, 1010, 50], [T + 15 * 60e3, 1000, 50]] }]);
  await J.scoreSellMeets(api, Date.now(), cfg);
  ms = J.sellMeets();
  assert.equal(by('P4').rp, 0.25); assert.equal(by('P4').good, true);
  const n = J.sellMeets().length;
  assert.equal(await J.scoreSellMeets(api, Date.now(), cfg), 0, '다 채점했으면 다시 안 함'); assert.equal(J.sellMeets().length, n);
});

test('📏 🏃 더 들고 가기가 막혀도(sellKept) 코드가 판 회의가 재시뮬로 계속 채점돼 풀릴 수 있음 · 🧷 팔기 막기(holdWeak)도', () => {
  const r = (want, rp) => ({ pid: 'x', act: 'sell', want, rp, ret20: -1, good: true });
  const bad = [...Array(5)].map(() => r('run', -0.2));
  assert.equal(keptTooLong(J.sellMeetStats(bad)), true);
  assert.equal(keptTooLong(J.sellMeetStats([...bad, ...[...Array(6)].map(() => r('run', 0.4))])), false, '코드가 판 뒤 재시뮬상 들고 가는 게 나았으면 다시 풀림');
  const w = (rp) => ({ pid: 'y', act: 'stop', want: 'sell', rp, ret20: 1, good: true });
  assert.equal(sellTooEarly(J.sellMeetStats([...Array(5)].map(() => w(0.3)))), true);
  assert.equal(sellTooEarly(J.sellMeetStats([...Array(5)].map(() => w(0.3)).concat([...Array(6)].map(() => w(-0.4))))), false, '막은 팔기가 실제로는 맞았으면 다시 풀림');
  assert.equal(J.sellMeetStats([{ pid: 'z', act: 'hold', code: 1, ret20: 1, good: true }]).n, 0, '코드 행은 성적에서 뺌');
});

test('🔬 v154 리뷰: 손실 중 약한 신호도 4번에 1번은 진짜 회의 (팔자고 해도 그대로) · 회의가 팔자고 한 값만 부검 비교값(코드 값보다 우선)', async () => {
  S.save('autRules', { active: ['noMeetLoss'] });
  try {
    const { e, calls } = await engine(998, [{ decision: 'SELL_ALL', stop_price: 0, summary: '정리' }]);
    Object.assign(e.cfg, { upbit: false, binance: false });
    const p = pos({ maxPx: 1008 }); e.st.positions = [p];
    for (let i = 0; i < 3; i++) assert.equal((await e.sellMeeting(p, '수익 절반 넘게 반납', 998)).code, true);
    assert.equal(calls.length, 0); assert.deepEqual([p.nml.px, p.nml.code], [998, 1]);
    const a = await e.sellMeeting(p, '수익 절반 넘게 반납', 998);
    assert.ok(calls.length > 0, '4번째는 AI 회의'); assert.deepEqual([a.act, a.want], ['hold', 'sell']);
    assert.equal(e.st.positions.length, 1, '팔자고 해도 규칙대로 그대로 (주문 없음)');
    assert.deepEqual([p.nml.px, p.nml.code], [998, undefined], '회의가 팔자고 한 값 (code 아님)');
  } finally { S.save('autRules', { active: [] }); }
});
