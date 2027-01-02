// v228.277 🪑 통일된 코인 회의: AI 0번 · 신호 · 거절 코드 · 나중 시각 · 금액 · 매도 행동 · 연패 · 중복 · 낡은 시세 · 잔고 · 손익 나누기 · 격리
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
process.env.GICHAN_AI_ENABLED = 'false'; /* 기본 시험은 AI 0번 */ delete process.env.GICHAN_RSS_URLS;
const S = await import('../../app/js/store.js'), L = await import('../../app/js/meetline.js'), O = await import('../../app/js/meetone.js'), G = await import('../../app/js/gichan.js'), A = await import('../../app/js/agents.js'), M = await import('../../app/js/meetcode.js'), N = await import('../../app/js/news.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 600));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), MIN = 60e3, clean = () => { mem.clear(); M._mcReset(); O.cbReset(); O.moReset(); G.gcReset(); };
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 }, cf: { mtf: 3 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (over = {}, cx = {}, c0 = {}, keep = false) => {
  if (!keep) clean(); const P = (Array.isArray(over) ? over : [over]).map(pickR), calls = [], said = [];
  const llm = { ready: true, ask: async q => { calls.push(q.who); return { json: { verdict: 'BEARISH', why: 'x' } }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', ...cx, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: {}, day: { trades: 0, realized: 0, startEquity: 1e6 }, today: '2026-12-31', needConf: 99, newsFetch: async () => { throw new Error('x'); }, ...c0 };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] }); return { r, calls, said, ctx, rows: O.moBook().rows, sw: O.moBook().sw };
};
const F = (o = {}) => { const f = O.features4(pickR(), {}); for (const k of ['tech', 'flow', 'vol', 'risk']) Object.assign(f[k], o[k]); return f; };

test('매수 회의 끝까지: 삼 · AI 0번 · 점수 없음 · 감사 기록 칸', async () => {
  const a = await run(); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.r.notes) + JSON.stringify(a.said.slice(-5))); assert.equal(a.r.mo, 1); assert.deepEqual(a.calls, []); assert.deepEqual(a.r.board, []); assert.equal(A.passes(a.r, a.ctx), true);
  const x = a.rows[0]; for (const k of ['triggered_signals', 'primary_signal', 'final_action', 'blocked_by_gate']) assert.ok(k in x, k); for (const k of ['signal_code', 'confidence_flags', 'snapshot_ts', 'blocked_reason']) assert.ok(k in x.signals[0], k);
  assert.ok(a.r.plan.sp <= 1.2); assert.ok(!a.said.some(([, t]) => /\d점/.test(t)), JSON.stringify(a.said)); for (const w of ['TARO', 'DIANA', 'NOVA', 'VIBE', 'BULL', 'BEAR', 'ACE', 'BLITZ']) assert.ok(a.said.some(s => s[0] === w), w);
});
test('추격 매수 차단 남음 · 겹친 20분 점검은 한 번', async () => { const a = await run({ sf: { ...pickR().sf, m5: { ...pickR().sf.m5, rsi14: 77 } } }); assert.equal(a.rows.at(-1).blocked_by_gate, 'CHASE'); clean(); const x = eng(), p = pos(); x.e.st.positions = [p]; x.e.prices['KRW-AAA'] = 1000; await Promise.all([1, 2, 3].map(() => x.e.sellMeeting(p, 'scalptime', 1000))); assert.equal(x.sells.length, 0); assert.equal(O.moBook().rows.length, 1); });
test('안 산 회의 뒤에도 10분마다 다시 봄 (AI 아끼기 건너뜀 없음) · 끄면 예전 기억 그대로', async () => { for (const [v, n] of [['on', 0], ['off', 1]]) { clean(); const x = eng({ meetOne: v, aiDailyBudgetKRW: 0 }); x.e.st.recentNo = { 'KRW-AAA': { at: Date.now(), px: 1 } }; x.e.st.lastMeet = { at: Date.now(), decision: 'HOLD' }; await x.e.cycle(); assert.equal(Object.keys(x.e.st.recentNo).length, n, v); assert.equal(!!x.e.st.lastMeet, !!n, v); } });
test('AI 잠금: 부르면 오류 · 준비 안 됨', async () => { const k = O.moLock({ ready: true, ask: async () => 1 }, S.DEFAULT_SETTINGS); assert.equal(k.ready, false); assert.equal(k.gic, null); await assert.rejects(k.ask({}), /AI 0번/); });
test('거절 코드: 하나씩', async () => {
  const no = async (o, code, c0) => { const a = await run(o, {}, c0); assert.notEqual(a.r.decision, 'BUY', code); assert.equal(a.rows.at(-1)?.blocked_by_gate, code, JSON.stringify(a.rows) + JSON.stringify(a.said.slice(-3))); assert.deepEqual(a.calls, []); return a; };
  await no({ cf: { mtf: 1 } }, 'MTF_LOW'); await no({ book: { imbalance: 0.4, spreadPct: 0.3 } }, 'SPREAD_WIDE'); await no({ obk: { ...pickR().obk, b: [[1000, 1000]] } }, 'DEPTH_LOW'); await no({}, 'CRASH', { btc15: -3 }); await no({ sf: { ...pickR().sf, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: false } }, tape: { buyPct1: 56 }, market: 'KRW-AAA', f: { ...pickR().f } }, 'CALLS_LOW', { snap: { at: new Date().toISOString(), market: { btcChg24h: -5 }, picks: [pickR({ sf: { ...pickR().sf, m5: { rsi14: 58, aboveEma20: false } } })] } });
  const q = await run({ book: { imbalance: 0, spreadPct: 0.05 } }); assert.equal(q.r.decision, 'HOLD'); assert.match(JSON.stringify(q.r.notes), /신호 없음/);
  const R0 = { spread: 0.05, bids: 9e9, krw: 6000, news: null, hv: '', bear: {} }; const g = (f, o = {}) => O.blitzGuard({ F: F(f), R0, r5: 0, btc15: 0, ...o })?.code;
  if (M.decide_risk_verdict(R0).verdict !== 'REJECT') { assert.equal(g({}), undefined); assert.equal(g({ vol: { pn: 35 } }), 'SHAKE_HIGH'); assert.equal(g({ flow: { imb: -0.3 } }), 'SELL_PRESSURE'); assert.equal(g({}, { cool: true }), 'COOLDOWN'); assert.equal(g({}, { drift: 0.31 }), 'SLIPPAGE'); assert.equal(g({ risk: { news: 'BLOCK_BAD_NEWS' } }), 'BAD_NEWS'); assert.equal(g({ tech: { mtf: null } }), 'SCHEMA_FAIL'); }
  for (const r of ['MTF_LOW', 'SPREAD_WIDE', 'COOLDOWN', 'DEPTH_LOW', 'REGIME_BLOCK', 'SCHEMA_FAIL', 'SUB10M_ALT_GUARD']) assert.ok(O.REJECT[r], r);
});
test('시완 신호 6개: 확인 3개가 다 맞아야 · 합치기 · 순서', () => {
  const S0 = O.siwanSignals(F({ tech: { pos60: 95, rsi: 30, turn: 'golden', emaGap: 0.2, ema: true }, flow: { vx: 3 }, risk: { news: 'BULLISH' } })); assert.deepEqual(S0.map(s => s.signal_code), ['SW_BRK_VOL', 'SW_NEWS_CATALYST', 'SW_PB_MA', 'SW_FLOW_IMB', 'SW_REGIME_FLIP', 'SW_OVERSOLD_REV']); for (const s of S0) for (const k of ['priority', 'suggested_style', 'cooldown_sec', 'pass_bool', 'reason_tags']) assert.ok(k in s);
  const m = O.mergeSignals(S0); assert.equal(m.primary.signal_code, 'SW_BRK_VOL'); assert.equal(m.extra.length, 5); assert.equal(S0.find(s => s.suggested_style === 'SWING').signal_code, 'SW_REGIME_FLIP');
  assert.ok(O.siwanSignals(F({ flow: { sp: 0.3 } })).every(s => !s.pass_bool && s.blocked_reason === 'SPREAD_WIDE')); assert.equal(O.siwanSignals(F({ flow: { buy: null, vx: null, imb: 0.4 } })).length, 0); assert.ok(O.siwanSignals(F({ risk: { wall: true } })).every(s => s.blocked_reason === 'WALL_NEAR'));
});
test('승우 순서: 살지 말지 먼저 · 안 사면 뒤 칸 비움 · 스윙만이면 기록만 · 스캘핑도 있으면 스캘핑', async () => {
  const H = O.aceBuy({ a: { ok: false }, b: { ok: false }, c: { ok: true }, d: { ok: true } }, { ok: true }, null, null); assert.deepEqual([H.direction, H.code, H.style, H.entry, H.stop, H.target], ['HOLD', 'CALLS_LOW', null, null, null, null]);
  const f = { ...pickR().f, macdTurn: 'golden' }, a = await run({ f, book: { imbalance: 0.1, spreadPct: 0.05 } }); assert.equal(a.rows.at(-1).blocked_by_gate, 'SWING_SHADOW', JSON.stringify(a.rows)); assert.equal(a.sw.length, 1); assert.notEqual(a.r.decision, 'BUY');
  const g = { ...pickR().sf, m5: { rsi14: 34, atrPct: 0.5, aboveEma20: true } }, b = await run({ f, sf: g, book: { imbalance: 0.1, spreadPct: 0.05 } }); assert.equal(b.r.decision, 'BUY', JSON.stringify(b.said.slice(-4))); assert.equal(b.r.sg, 'SW_OVERSOLD_REV'); assert.equal(b.sw.length, 1);
});
test('나중 시각 자료 · 낡은 시세 · 못 읽은 시각이면 안 삼', async () => {
  const t = Date.now(); assert.deepEqual(O.futureLeak({ a: { at: t + 1 }, b: [{ snapshot_ts: t }], c: { openedAt: new Date(t + 5e3).toISOString() } }, t), ['a.at', 'c.openedAt']); assert.deepEqual(O.futureLeak({ F: O.features4(pickR(), { now: t }) }, t), []);
  for (const at of [t - 91e3, t + 60e3, NaN]) { const a = await run({}, {}, { snap: { at: Number.isFinite(at) ? new Date(at).toISOString() : '', market: {}, picks: [pickR()] } }); assert.equal(a.r.decision, 'HOLD'); assert.match(JSON.stringify(a.r.notes), /낡음/); }
});
test('기찬: 규칙 · AI 는 셋 다 맞을 때만', async () => {
  const now = Date.now(), a = (...T) => T.map(title => ({ title, at: now - MIN })), V = (...T) => G.gcRule(a(...T), now); assert.equal(G.gcRule([], now).verdict, 'NEUTRAL'); assert.equal(V('에이코인, 대형 은행과 제휴').verdict, 'BULLISH'); assert.equal(V('에이코인 거래지원 종료 공지').verdict, 'BLOCK_BAD_NEWS'); assert.equal(G.gcRule([{ title: '에이코인 거래지원 종료', at: now + 9e5 }], now).verdict, 'NEUTRAL', '나중 기사');
  const mix = a('에이코인, 대형 은행과 제휴', '에이코인 대량 매도에 급락'), amb = G.gcRule(mix, now); assert.equal(amb.kind, 'AMBIGUOUS', JSON.stringify(amb)); assert.equal(V('미국 SEC 에이코인 관련 발언').kind, 'HIGH_IMPACT_CANDIDATE');
  delete process.env.GICHAN_AI_ENABLED; let n = 0; const ask = async () => { n++; return { json: { verdict: 'BEARISH', why: 'w' } }; }, J = (arts, o = {}) => G.gcJudge({ market: 'KRW-A', arts, ask, cfg: {}, now, cyc: { n: 0 }, ...o });
  G.gcReset(); await J(mix); await J(mix, { cfg: { gichanAi: 'on' } }); assert.equal(n, 1); await J(mix, { cfg: { gichanAi: 'on' } }); assert.equal(n, 1, '30분 재사용'); G.gcReset(); process.env.GICHAN_AI_ENABLED = 'false'; await J(mix, { cfg: { gichanAi: 'on' } }); assert.equal(n, 1); process.env.GICHAN_AI_ENABLED = 'true';
  for (const t of ['에이코인, 대형 은행과 제휴', '에이코인 거래지원 종료 공지', '평범한 소식']) await J(a(t)); assert.equal(n, 1, '명확하면 0번'); assert.equal((await J(mix)).verdict, 'BEARISH'); assert.equal(n, 2); G.gcReset(); assert.equal((await J(mix, { cyc: { n: 1 } })).verdict, 'NEUTRAL'); assert.equal(n, 2, '회의당 1번');
  assert.equal((await J(mix, { ask: async () => { throw new Error('x'); } })).verdict, 'NEUTRAL'); G.gcReset(); assert.equal((await J(mix, { ask: () => new Promise(() => {}), tmoMs: -400 })).verdict, 'NEUTRAL'); process.env.GICHAN_AI_ENABLED = 'false';
});
test('뉴스 주소: 파일이 예전 네 곳과 같음 · 환경변수 · 이상한 주소 거름 · 코드에 주소 없음', async () => {
  const f = G.feedsFrom(JSON.parse(read('app/config/news_feeds.json'))); assert.deepEqual(Object.keys(f), Object.keys(N.FEEDS)); for (const k of Object.keys(f)) assert.equal(f[k].path, N.FEEDS[k].path);
  assert.deepEqual(Object.keys(G.feedsFrom({ feeds: [{ id: 'a', url: 'http://x.com/a' }, { id: 'b', path: '/etc/../x' }, { id: 'c', url: 'https://u:p@x.com' }, { id: 'd', url: 'https://ok.com/rss' }, { id: 'e', url: 'https://localhost/' }] })), ['d']); process.env.GICHAN_RSS_URLS = 'https://a.com/rss, https://b.com/x'; assert.equal(Object.keys(G.envFeeds()).length, 2); delete process.env.GICHAN_RSS_URLS; assert.ok(!/https?:\/\/[a-z]/i.test(read('app/js/gichan.js')));
  const q = []; await N.fetchFeed('https://relay', 'KEY', { name: 'x', url: 'https://ok.com/rss', path: 'url:x' }, { fetchImpl: async (u, o) => { q.push([u, JSON.stringify(o)]); return { ok: false, status: 404, text: async () => '' }; }, wait: async () => {} }).catch(() => {}); if (q.length) { assert.equal(q[0][0], 'https://ok.com/rss'); assert.ok(!q[0][1].includes('KEY')); }
});

// ── 주문 ──
function eng(cfg = {}, st = {}) {
  const buys = [], sells = [], says = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { ...S.DEFAULT_SETTINGS, claudeKey: '', mode: 'live', style: 'scalp', scalpAuto: true, protect: false, capitalKRW: 7e5, maxPositionPct: 40, riskPerTradePct: 2, dailyLossPct: 15, maxOpen: 30, maxTradesPerDay: 300, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, waits: [], positions: [], orderIntents: [], coinBase: {}, ...st }); Object.assign(e.st.day, { realized: 0, trades: 0, startEquity: 7e5 }); e.equity = () => 7e5;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => 1e6, leftover: () => [], preBuy: e.broker?.preBuy, buy: async (s, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; }, sell: async (s, p, px, why) => { sells.push([why, p.qty]); return { qty: p.qty, avg: px, proceeds: p.qty * px, fee: 0 }; } };
  e.acc = []; e.ob = { asks: 1, bids: 1 }; e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: e.prices[x] || 1000 })), warnings: async () => [], candles: async () => e.c1 || [], orderbook: async ms => [{ market: ms[0], orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: e.ob.asks, bid_size: e.ob.bids }] }], ticks: async () => [], accounts: async () => e.acc };
  O.moWrap(e); return { e, buys, sells, says };
}
const R = (o = {}) => ({ ml: 1, mo: 1, sg: 'SW_FLOW_IMB', ts: Date.now(), decision: 'BUY', market: 'KRW-AAA', name: '에이', pick: pickR(), plan: { sp: 0.9, tp: 1.8, size_pct: 100 }, zen: { thesis: 't', invalidation: 'i' }, ace: { decision: 'BUY', confidence: 0 }, via: 'meet', ...o });
test('금액: 설정대로 · 비중 · 한도 안 · 팔 때 5,000원 밑이면 안 삼', async () => {
  for (const [k, w] of [['6000', 6000], ['20000', 20000], [undefined, 15000]]) { clean(); const x = eng({ meetKrw: k }); assert.equal(await x.e.propose(R()), 'buy', x.says.join('|')); assert.deepEqual(x.buys, [w]); assert.equal(x.e.st.positions[0].ai.sg, 'SW_FLOW_IMB'); }
  clean(); let x = eng({ meetKrw: 'risk' }); await x.e.propose(R()); assert.equal(x.buys[0], 280000, '한 코인 한도 40%'); clean(); x = eng({ meetKrw: 'risk', riskPerTradePct: 0.1 }); await x.e.propose(R()); assert.ok(x.buys[0] < 70000 && x.buys[0] > 50000, String(x.buys));
  clean(); x = eng({ meetKrw: '5000' }); assert.equal(await x.e.propose(R()), 'block'); clean(); x = eng({ meetKrw: '50000', maxPositionPct: 1 }); await x.e.propose(R()); assert.deepEqual(x.buys, [7000], '한도까지 줄임'); clean(); x = eng({ meetKrw: '20000' }); x.e.st.day.realized = -2e5; assert.equal(await x.e.propose(R()), 'block'); assert.equal(L.moMin(5990, 0.5), false); assert.equal(L.moMin(6000, 1.2), true); clean(); x = eng(); x.e.broker.cashKRW = async () => 5800; assert.equal(await x.e.propose(R()), 'block'); assert.deepEqual(x.buys, []); clean(); x = eng({ meetKrw: 'risk' }); x.e.dayUnreal = () => -104000; await x.e.propose(R()); assert.ok(!x.buys[0] || x.buys[0] < 100000, `열린 손실도 셈 ${x.buys}`);
});
test('같은 신호·같은 봉 한 번만 · 낡은 시세 · 잔고 어긋남 · API 오류 · 비상 정지', async () => {
  clean(); let x = eng(); const r = R(); assert.equal(await x.e.propose(r), 'buy'); x.e.st.positions = []; assert.equal(await x.e.propose(r), 'block'); assert.match(x.says.join('|'), /DUPLICATE/); assert.equal(x.buys.length, 1);
  const no = async (re, o = {}, f = () => {}) => { clean(); x = eng(); f(x.e); assert.equal(await x.e.propose(R(o)), 'block', String(re)); assert.match(x.says.join('|'), re); assert.deepEqual(x.buys, []); }; await no(/STALE/, { ts: Date.now() - 91e3 }); await no(/STALE/, { ts: undefined });
  await no(/SYNC/, {}, e => { e.st.coinBase = { 'KRW-AAA': { base: 0, at: Date.now() } }; e.acc = [{ currency: 'AAA', balance: '10', locked: '0' }]; }); await no(/SYNC/, {}, e => { e.st.orderIntents = [{ id: 1, market: 'KRW-AAA' }]; }); await no(/API_BREAKER/, {}, e => { e.api.accounts = async () => { throw new Error('x'); }; }); await no(/./, {}, e => { e.st.kill = true; });
  clean(); O.cbNote(false); O.cbNote(false); assert.equal(O.cbOpen(), false); O.cbNote(false); assert.equal(O.cbOpen(), true); assert.equal(O.cbOpen(Date.now() + 301e3), false); const a = await run({}, {}, {}, true); assert.match(JSON.stringify(a.r.notes), /API 오류/);
});
test('연패: 3번이면 30분 · 5번이면 60분 · 이기면 짧게 · 조건 맞아야 풀림 · 유진 거래 안 셈', () => {
  const t0 = Date.now() - 50 * 3600e3, T = (...v) => v.map((p, i) => ({ at: new Date(t0 + i * 3600e3).toISOString(), opened: new Date(t0 + i * 3600e3 - 9e5).toISOString(), pct: p, mode: 'live', why: 'stop', ai: { mo: 1, sg: 'SW_PB_MA' } })), th = (...v) => O.throttle(T(...v), 'live', t0 + (v.length - 1) * 3600e3 + MIN);
  assert.equal(th(-1, -1).on, false); let x = th(-1, -1, -1); assert.deepEqual([x.on, x.level, x.wait], [true, 1, true]); assert.equal(th(-1, -1, -1, -1, -1).level, 2); assert.equal(th(-1, -1, -1, -1, -1, 0.2).level, 1); assert.equal(th(-1, -1, -1, 0.1, 0.1).on, false); assert.equal(th(-1, -1, -1, -0.1, 1).on, true); assert.equal(th(-1, -1, -1, -0.1, 1, -0.2).on, false, '최근 3번 합 플러스');
  const old = O.throttle(T(-1, -1, -1), 'live', Date.now()); assert.deepEqual([old.on, old.wait], [true, false], '시간만으로 안 풀림'); assert.equal(O.throttle(T(-1, -1, -1).map(t => ({ ...t, ai: {} })), 'live').on, false); assert.equal(O.throttle(T(-1, -1, -1), 'dry').on, false);
  const tg = O.streakTags(x, [{ side: 'B', t: t0, blocked_by_gate: 'MTF_LOW' }]); assert.deepEqual([tg.sig[0], tg.why[0], tg.gate[0]], [['SW_PB_MA', 3], ['stop', 3], ['MTF_LOW', 1]]);
});

// ── 매도 ──
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-AAA', name: '에이', mode: 'live', qty: 6, entry: 1000, cost: 6000, stop: 990, initStop: 990, target: 1018, openedAt: Date.now() - 12 * MIN, scalp: true, via: 'meet', maxPx: 1000, ai: { ml: 1, mo: 1, px: 1000, sg: 'SW_PB_MA' }, ...o });
const f1 = (p, px, o = {}) => ({ ...O.feat1(p, px, { cost: 0.18 }), r5: 0.2, ma: true, imb: 0.2, vx: 1, c1m: 0.1, btc5: 0, rng: 0.1, sp: 0.05, ...o }), sg = c => ({ signal_code: c, reason_tags: ['x'] });
test('승우 매도: 행동 · 안전 규칙', () => {
  const p = pos(), A1 = (f, c, o = {}) => O.aceSell(p, f, c ? [sg(c)] : [], { krw: 6000, ...o }); assert.deepEqual(O.ACTIONS, ['KEEP', 'EXIT_ALL', 'RAISE_STOP', 'TRAIL_STOP', 'HOLD_BEYOND_TP', 'EXTEND_TARGET', 'PARTIAL_SELL']);
  assert.equal(A1(f1(p, 995, { ma: false, r5: -1, imb: -0.5 }), 'JH_TREND_BREAK').action, 'EXIT_ALL'); assert.equal(A1(f1(p, 995, { imb: -0.6 }), 'JH_WALL_FLIP').action, 'KEEP'); const u = A1(f1(p, 1010, { imb: -0.6 }), 'JH_WALL_FLIP'); assert.equal(u.action, 'RAISE_STOP'); assert.ok(u.stop > 990 && u.stop < 1010);
  assert.equal(A1(f1(p, 1018), null, { target: true }).action, 'HOLD_BEYOND_TP'); assert.equal(A1(f1(p, 1018, { imb: null }), null, { target: true }).action, 'EXIT_ALL', '모르면 바로 팔기'); assert.equal(A1(f1(p, 995, { news: 'BLOCK_BAD_NEWS' }), 'JH_NEWS_RISK').action, 'EXIT_ALL');
  const f = f1(p, 1020), g = a => O.guardSell(a, p, f, 6000); assert.equal(g({ action: 'RAISE_STOP', stop: 989 }).action, 'KEEP'); assert.equal(g({ action: 'RAISE_STOP', stop: 1021 }).action, 'KEEP'); assert.equal(g({ action: 'HOLD_BEYOND_TP' }).action, 'EXIT_ALL'); assert.equal(g({ action: 'HOLD_BEYOND_TP', stop: 1005 }).action, 'HOLD_BEYOND_TP'); assert.equal(g({ action: 'TRAIL_STOP', trail: 0.1 }).trail, 0.5); assert.equal(g({ action: 'EXTEND_TARGET' }).blocked_by_gate, 'SHADOW'); assert.equal(g({ action: 'SELL_ALL' }).blocked_by_gate, 'SCHEMA_FAIL'); assert.equal(g({ action: 'PARTIAL_SELL' }).blocked_by_gate, 'MIN_ORDER');
  const h = f1(p, 1010, { imb: -0.6, ma: false, r5: -0.1 }), s = A1(h, 'JH_WALL_FLIP'); assert.notEqual(s.action, 'PARTIAL_SELL'); assert.equal(s.shadow[0].blocked_by_gate, 'MIN_ORDER'); assert.equal(A1(h, 'JH_WALL_FLIP', { krw: 13000 }).action, 'PARTIAL_SELL'); assert.equal(A1(h, 'JH_WALL_FLIP', { krw: 11000 }).action === 'PARTIAL_SELL', false);
  p.moAt = Date.now(); assert.equal(A1(f1(p, 1010, { imb: -0.6 }), 'JH_WALL_FLIP').action, 'KEEP', '쉬는 시간'); });
test('지훈 신호: 6개 · 한 번 튄 값은 안 믿음', () => {
  const p = pos({ maxPx: 1012 }), S6 = O.jihunSignals({ ...f1(p, 1003), news: 'BLOCK_BAD_NEWS', btc5: -0.8, c1m: -0.6, vx: 4, imb: -0.6 }, { stall: true }); assert.deepEqual(S6.map(s => s.signal_code), ['JH_NEWS_RISK', 'JH_BTC_RISKOFF', 'JH_TREND_BREAK', 'JH_MOM_FADE', 'JH_WALL_FLIP', 'JH_TTL_STALL']);
  const t = Date.now(), one = () => O.jihunSignals({ ...f1(pos(), 1000), imb: -0.6 }), a = one(), m = O.confirmTwice(a, undefined, t); assert.equal(a[0].pass_bool, false); assert.equal(a[0].blocked_reason, 'TRIGGER_UNCONFIRMED'); const b = one(); O.confirmTwice(b, m, t + 10e3); assert.equal(b[0].pass_bool, true); const c = one(); O.confirmTwice(c, m, t + 70e3); assert.equal(c[0].pass_bool, false);
});
test('진짜 엔진: 목표가 바로 팔기 · 손절은 회의 중에도 바로 · AI 0번', async () => {
  clean(); let x = eng(), p = pos(); x.e.st.positions = [p]; x.e.llm.ask = async () => { throw new Error('AI 불림'); }; await x.e.sellMeeting(p, 'target', 1019); assert.deepEqual(x.sells.map(s => s[0]), ['target'], x.says.join('|')); assert.equal(x.e.st.positions.length, 0);
  clean(); x = eng(); p = pos(); x.e.st.positions = [p]; x.e.prices['KRW-AAA'] = 989; (x.e.sellBusy ||= new Set()).add(p.id); await x.e.fastCheck(p, 989); assert.deepEqual(x.sells.map(s => s[0]), ['stop'], '회의 중이어도 손절'); assert.equal(O.moBook().rows.length, 0, '회의 기록 없음');
});
test('진짜 엔진: 약한 신호 두 번 확인 → 회의 → 판매 · 손절선 안 내려감 · 반 팔기', async () => {
  const bars = (d = 0) => Array.from({ length: 21 }, (_, i) => ({ trade_price: 1000 + i * d, opening_price: 1000 + i * d, high_price: 1001 + i * d, low_price: 999 + i * d, candle_acc_trade_price: 1e6 }));
  clean(); let x = eng(), p = pos(); x.e.st.positions = [p]; x.e.prices['KRW-AAA'] = 995; x.e.c1 = bars(2); x.e.ob = { asks: 9, bids: 1 }; const t = Date.now(); await O.moWatch(x.e, p, 995, t); assert.equal(x.sells.length, 0, '첫 확인'); await O.moWatch(x.e, p, 995, t + 5e3); assert.equal(x.sells.length, 0); await O.moWatch(x.e, p, 995, t + 11e3); assert.equal(x.sells.length, 1, JSON.stringify(O.moBook().rows) + x.says.join('|')); assert.equal(x.sells[0][0], 'meetsell');
  const r = O.moBook().rows.at(-1); assert.deepEqual([r.side, r.final_action, r.note], ['S', 'EXIT_ALL', undefined]); assert.equal(S.load('sellmeets', []).at(-1).mo, 1);
  clean(); x = eng(); p = pos({ qty: 13, cost: 13000, maxPx: 1010 }); x.e.st.positions = [p]; const f = f1(p, 1010, { imb: -0.6, ma: false, r5: -0.1 }); await O.moSell(x.e, p, 1010, { f, S: [{ ...sg('JH_WALL_FLIP'), snapshot_ts: f.snapshot_ts }], now: f.snapshot_ts }); assert.deepEqual(x.sells, [['meethalf', 6.5]], x.says.join('|')); assert.equal(p.halfDone, true); assert.ok(p.stop >= 1000); assert.equal(x.e.st.positions.length, 1);
});
test('20분 점검: 한 번은 5분 더 · 두 번째는 팖', async () => { clean(); const x = eng(), p = pos(); x.e.st.positions = [p]; x.e.prices['KRW-AAA'] = 1000; x.e.ob = { asks: 1, bids: 1 }; await x.e.sellMeeting(p, 'scalptime', 1000); assert.equal(x.sells.length, 0); assert.ok(p.extendUntil > Date.now()); assert.ok(p.stop >= 990); await Promise.all([x.e.sellMeeting(p, 'scalptime', 1000), x.e.sellMeeting(p, 'scalptime', 1000)]); assert.equal(x.sells.length, 0, '5분 안에는 안 팖'); p.extendUntil = Date.now() - 1; await x.e.sellMeeting(p, 'scalptime', 1000); assert.equal(x.sells[0][0], 'scalptime'); });
test('격리: 유진·데스크·직접·코드 매수·큰 코인은 예전 길 · 끄면 모두 예전 길', async () => {
  const c = { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'live' }; assert.equal(O.moPos(pos(), c), true); for (const o of [{ via: 'desk', ai: {} }, { via: 'sqzh', ai: {} }, { via: 'tk:x', ai: {} }, { own: 1 }, { big4: 1 }, { mode: 'hand' }, { dk: {} }, { via: 'hunt', ai: {} }]) assert.equal(O.moPos(pos(o), c), false, JSON.stringify(o)); assert.equal(O.moPos(pos(), { ...c, meetOne: 'off' }), false);
  const q = [], e = { cfg: c, sellMeeting: (p, s) => { q.push(['m', p.via, s]); }, softWatch: p => { q.push(['w', p.via]); }, ui: {} }; O.moWrap(e); O.moWrap(e); e.sellMeeting(pos({ via: 'desk', ai: {} }), 'target', 1); e.softWatch(pos({ via: 'tk:x', ai: {} }), 1); assert.deepEqual(q, [['m', 'desk', 'target'], ['w', 'tk:x']]);
  for (const f of ['meetone', 'gichan']) assert.ok(!/stock|toss|042700|VOO/i.test(read(`app/js/${f}.js`).replace(/^\/\/.*$/gm, '').replace(/stocktwits/gi, '')), f);
});
test('스위치 셋은 서로 영향 없음', async () => {
  const c = { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'live' }; assert.deepEqual([c.meetOne, c.meetKrw, c.gichanAi], ['on', '15000', 'on']); assert.equal(L.moOn({ ...c, gichanAi: 'on', meetKrw: 'risk' }), true); delete process.env.GICHAN_AI_ENABLED; assert.equal(G.gcOn({ ...c, meetOne: 'off' }), true); assert.equal(G.gcOn({ ...c, gichanAi: 'off' }), false); process.env.GICHAN_AI_ENABLED = 'false'; assert.equal(L.moSize({ ...c, maxPositionPct: 40, riskPerTradePct: 2, gichanAi: 'on' }, { equity: 7e5 }), 15000);
  clean(); const x = eng({ meetOne: 'off', meetKrw: '50000' }); await x.e.propose(R({ mo: undefined, sg: undefined })); assert.deepEqual(x.buys, [6000], '예전 길은 6,000원'); });
test('손익 나누기: 합이 실제와 같음 · 1분·5분 뒤 · 채점', () => {
  const v = O.evSplit({ s: 1000, f: 1002, y0: 1.5, net: 0.9 }, 0.08); assert.ok(Math.abs(v.sig + v.mgmt + v.drag - 0.9) < 0.011); assert.ok(v.drag < 0);
  clean(); const t = Date.now() - 2 * 3600e3, p = pos({ openedAt: t }), e = { st: { positions: [p] }, prices: { 'KRW-AAA': 998 }, cfg: { ...S.DEFAULT_SETTINGS, feePct: 0.04 }, polls: [] }, tk = (n, px) => { e.prices['KRW-AAA'] = px; e.polls = [{ at: n, px: { 'KRW-AAA': px } }]; O.moTick(e, n); };
  tk(t, 1000); tk(t + 61e3, 998); tk(t + 310e3, 1003); S.save('journal', [{ pid: 'p1', market: 'KRW-AAA', at: new Date(t + 6e5).toISOString(), pct: 0.5, why: 'meetsell', mode: 'live', ai: p.ai }]); e.st.positions = []; tk(t + 7e5, 1005); tk(t + 9e5, 1020); const r = O.moBook().ev[0]; assert.deepEqual([r.as1, r.as5, r.net, r.y0], [-0.2, 0.3, 0.5, 1.8], JSON.stringify(r)); assert.ok(Math.abs(r.sig + r.mgmt + r.drag - 0.5) < 0.011); assert.equal(O.evStat().n, 1);
  clean(); O.moAdd([{ side: 'B', m: 'KRW-B', final_action: 'HOLD', blocked_by_gate: 'MTF_LOW', px: 100 }], t); tk(t + 3601e3, 1); e.polls = [{ at: t + 3602e3, px: { 'KRW-B': 102 } }]; O.moTick(e, t + 3602e3); assert.equal(O.rejectStat()[0].k, 'MTF_LOW'); assert.ok(O.rejectStat()[0].y > 1.5); assert.match(O.moCard({ ...S.DEFAULT_SETTINGS, style: 'scalp' }), /새 회의 기록/);
});
test('연결 · 손대지 않은 파일', () => { for (const [f, r] of [['app/index.html', /name="meetOne"[\s\S]*name="meetKrw"[\s\S]*name="gichanAi"/], ['app/js/main.js', /c\.meetKrw = /], ['app/js/backup.js', /'meetOneLog'/], ['app/sw.js', /meetone\.js.*gichan\.js.*news_feeds\.json/], ['app/js/zlab.js', /moCard\(/], ['app/js/simpass.js', /moInstall/]]) assert.match(read(f), r, f); assert.ok(Engine.prototype.__moIn); assert.equal(typeof L.MLH.pre, 'function'); });
