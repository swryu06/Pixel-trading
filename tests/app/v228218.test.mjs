// 🧭 v228.218 리스크 팀 독립·같은 양식(캐시) · 다인 기본값 매수 · 🎯 태오 목표 올리기 연습/실전
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const T = await import('../../app/js/tgtup.js');
const D = await import('../../app/js/dainpass.js');
const DP = await import('../../app/js/dainplan.js');
const { riskTeamCode, RISK_K } = await import('../../app/js/codecrew.js');
const H = 3600e3, DAY = 24 * H, T0 = Date.parse('2026-12-20T00:00:00Z'), cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05 };

const pick = (over = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf: { price: 1000, ret5m: 0.3, ret15m: 0.8, ret30m: 1.2, ret60m: 1.5, posIn60mRangePct: 60, vsVwap60mPct: 0.4, value5mVsAvg: 2, upBars10m: 7, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 62, paceX: 1.8, depthRatio: 1.5 }, q: 0, sim: null, book: { spreadPct: 0.05 }, ...over });
const HV = (v, o = {}) => ({ verdict: v, reasons: v + '이유', risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0, premortem: '실패 이유', hard: '', ...o });
function fake(P, script, { caches = false, delay = {} } = {}) {
  const reqs = [], log = [];
  return { reqs, log, ready: true, caches, async ask(q) {
    const who = q.who; reqs.push(q); log.push([who, 's', Date.now()]);
    if (delay[who]) await new Promise(r => setTimeout(r, delay[who]));
    const items = P.map(p => ({ market: p.market, score: 3, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') { log.push([who, 'e', Date.now()]); return { text: who, json: null }; }
    else if (who === 'ACE') j = { verdict: 'approve', decision: 'BUY', confidence: 85, size: 1, size_multiplier: 1, stop: 0, target: 0, reason: '산다', premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' };
    else j = script[who];
    log.push([who, 'e', Date.now()]);
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (P, c = {}) => ({ cfg: { ...S.DEFAULT_SETTINGS, relayUrl: '', strongFast: false, maxReview: 1, zenCheck: false, ...c }, snap: { picks: P, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, zenOff: true });
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} }; };

test('🛡 태오·민호는 서로 안 보고 같이 · 서진은 둘 다 끝난 뒤 · 앞부분 자료와 양식이 셋 다 글자 하나까지 같음', async () => {
  mem.clear(); const P = [pick()];
  const o = io(), llm = fake(P, { AGGR: HV('approve', { target: 1100 }), CONS: HV('approve'), NEUT: HV('approve') }, { delay: { AGGR: 60, CONS: 20 } });
  const r = await A.runResearch(llm, ctx(P), o);
  assert.equal(r.decision, 'BUY', JSON.stringify([r.reason, r.riskWhy, o.said.slice(-4)]));
  const q = w => llm.reqs.find(x => x.who === w), at = (w, k) => llm.log.findIndex(x => x[0] === w && x[1] === k);
  assert.ok(at('CONS', 's') < at('AGGR', 'e'), '민호가 태오 답을 안 기다림'); assert.ok(at('NEUT', 's') > at('AGGR', 'e') && at('NEUT', 's') > at('CONS', 'e'), '서진은 둘 다 끝난 뒤');
  for (const w of ['CONS', 'NEUT']) { for (const k of ['lead', 'fix', 'shared', 'model', 'effort', 'think', 'maxTokens']) assert.deepEqual(q(w)[k], q('AGGR')[k], `${w} ${k}`); assert.deepEqual(q(w).schema, q('AGGR').schema); }
  assert.ok(q('AGGR').shared.startsWith(q('AGGR').fix)); assert.match(q('AGGR').shared, /대상: 에이/);
  assert.doesNotMatch(q('CONS').system + q('CONS').user, /반박|앞 사람 의견\]\n|approve이유/); assert.match(q('NEUT').user, /앞 사람 의견\]\n- 태오/); assert.match(q('CONS').system, /태오의 의견은 보지 않습니다/);
  assert.match(q('AGGR').system, /올린 목표 가격/); assert.doesNotMatch(q('CONS').system, /올린 목표 가격/);
  assert.equal(r.guard.team.AGGR.haiku.target, 1100, '태오가 적은 올린 목표가 주문 자리까지 감'); assert.ok(r.plan.target_price < 1100, '주문 계획은 안 올라감');
});

test('🚀 태오 크기는 ×1 까지', () => {
  assert.equal(RISK_K.aggrMax, 1);
  assert.ok(riskTeamCode(pick({ tape: { buyPct: 80, paceX: 2, depthRatio: 2 }, sf: { ...pick().sf, value5mVsAvg: 4 } }), true, false, { plan: { stop_price: 994, target_price: 1020 }, rt: 0.18 }).AGGR.size_multiplier <= 1);
});

test('🔍 다인 기본값 매수: 확인된 결함 3가지만 정지 · 나머지 ×0.75/×0.5 · 동헌 매도벽은 실제 호가로 확인될 때만 관망', () => {
  mem.clear(); D._dpReset();
  const c = { ...S.DEFAULT_SETTINGS, mode: 'dry' }, z = (o = {}) => ({ verdict: 'HOLD', conviction: 50, risk_codes: ['downtrend'], ...o });
  const go = (o = {}) => D.dpTry({ z: z(), dp: { ok: true, d: {}, plan: { stop_price: 990, target_price: 1020 } }, top: { market: 'KRW-AAA', name: '에이', total: 2 }, pick: pick(), cfg: c, io: {}, codes: [], ...o });
  assert.equal(go().q.k, 0.75); assert.equal(go({ z: z({ conviction: 10 }) }).q.k, 0.75); assert.equal(go({ z: z({ conviction: 60 }) }).q.k, 0.5); assert.equal(go({ z: z({ conviction: 95, risk_codes: ['btc_drop', 'notice', 'thin_book'] }) }).q.k, 0.5, 'AI 말만으로는 안 멈춤');
  assert.equal(go({ z: z({ verdict: 'AVOID' }) }).q.k, 0.5);
  assert.equal(go({ hv: '해킹' }), null); assert.equal(go({ codes: ['thin_book'] }), null); assert.equal(go({ pick: pick({ aw: [{ p: 1010, k: 9e9 }] }) }), null); assert.equal(go({ upWarn: '업비트 유의' }), null);
  assert.ok(go({ pick: pick({ aw: [{ p: 1030, k: 9e9 }] }) }), '목표 위 매도벽은 괜찮음');
  const base = { stop_price: 985, target_price: 1030, calc: [] }, bear = { BEAR: { sug: { target_cap: 1010 }, claims: [] } };
  assert.ok(DP.debatePlan(base, 1000, false, 0.2, bear, () => true).hold); const n = DP.debatePlan(base, 1000, false, 0.2, bear, () => false); assert.equal(n.hold, null); assert.ok(n.warn.some(x => /확인 안 됨/.test(x)));
});

test('🎯 상한: 태오 값 · 1.3배 · +2.5% · 매도벽 −0.1% 중 가장 낮은 값 · 못 올리면 null', () => {
  const f = (o, askPct, aw) => T.tuRaise({ px: 1000, o, askPct, pick: { aw, ticker: { value24hKRW: 288e6 } } });
  assert.deepEqual(f(1.06, 5), { o: 1.06, u: 1.378, by: 'x' }); assert.deepEqual(f(1.06, 1.2), { o: 1.06, u: 1.2, by: 'ask' }); assert.deepEqual(f(2.2, 9), { o: 2.2, u: 2.5, by: 'abs' });
  const w = f(1, 5, [{ p: 1012, k: 9e7 }]); assert.equal(w.by, 'wall'); assert.ok(w.u <= (1012 * 0.999 / 1000 - 1) * 100 && w.u > 1.09);
  assert.equal(f(1, 5, [{ p: 1009, k: 9e7 }]), null, '벽이 기존 목표 앞'); assert.equal(f(1, 5, [{ p: 1012, k: 1e5 }]).by, 'x', '작은 벽은 무시');
  assert.equal(f(1, 0.9), null); assert.equal(f(2.6, 5), null); assert.equal(f(0, 5), null);
});

const row = (i, o, u, oh, uh, x = {}) => ({ t: T0 + i * 8 * H, id: 'r' + i, m: 'KRW-AAA', md: 'live', o: { n: o, h: oh }, u: { n: u, h: uh }, to: 1, tu: 1.3, ...x });
const good = (n = 30) => Array.from({ length: n }, (_, i) => i % 3 ? row(i, 0.8, 1.1, 1, 1) : row(i, -0.8, -0.8, 0, 0));
test('🎯 전환 기준: 30회·7일·도달률 5%p·+15%·역전 20% · 기존 평균 ≤0 이면 플러스 + 0.05%p', () => {
  const g = R => T.tuGate(T.tuStat(R));
  assert.ok(g(good()).ok, g(good()).no.join()); assert.ok(!g(good(29)).ok);
  assert.ok(!g(good().map((r, i) => ({ ...r, t: T0 + i * H }))).ok, '7일 안 됨');
  assert.match(g(good().map((r, i) => i < 5 && r.o.h ? { ...r, u: { n: 0.5, h: 0 } } : r)).no.join(), /도달률/);
  assert.match(g(good().map(r => r.o.h ? { ...r, u: { n: 0.81, h: 1 } } : r)).no.join(), /순수익/);
  assert.match(g(good().map((r, i) => i % 3 === 1 && i < 14 ? { ...r, u: { n: -0.8, h: 0 } } : { ...r, u: { n: r.u.n + 1, h: r.u.h } })).no.join(), /역전 손실 25%/);
  const s = { n: 30, days: 9, ho: 50, hu: 50, hn: 15, rv: 0, rr: 0 };
  assert.ok(T.tuGate({ ...s, ao: -0.02, au: 0.04 }).ok); assert.ok(!T.tuGate({ ...s, ao: -0.2, au: -0.01 }).ok); assert.ok(!T.tuGate({ ...s, ao: 0, au: 0.04 }).ok);
  assert.ok(!T.tuGate({ ...s, ao: 0.1, au: 0.2, rr: null }).ok);
});

test('🎯 실전 전환 → 최근 15회 역전 20% 초과면 연습 복귀 · 그 뒤 기록만 다시 셈 · ⚙ 그림자·끔·다른 모드는 실전 아님', () => {
  const now = T0 + 11 * DAY, v = { rows: good(), pend: [], open: {} };
  assert.equal(T.tuJudge({ ...v }, { ...cfg, tgtUp: 'shadow' }, now), ''); assert.equal(T.tuJudge({ ...v }, { mode: 'dry' }, now), '', '가상 기록과 안 섞임');
  assert.match(T.tuJudge(v, cfg, now), /🟢/); assert.ok(T.tuOn(v, cfg)); assert.ok(!T.tuOn(v, { ...cfg, tgtUp: 'off' })); assert.ok(!T.tuOn(v, { ...cfg, mode: 'dry' }));
  const lv = (i, bad) => ({ ...row(0, 0.8, bad ? -0.8 : 1.1, 1, bad ? 0 : 1), t: now + i * H, lv: 1 });
  v.rows.push(...Array.from({ length: 15 }, (_, i) => lv(i, i < 3))); assert.equal(T.tuJudge(v, cfg, now + DAY), '', '3/15 = 20% 는 그대로');
  v.rows.push(lv(15, 1), lv(16, 1), lv(17, 1), lv(18, 1)); assert.match(T.tuJudge(v, cfg, now + DAY), /↩/); assert.equal(v.live, 0);
  assert.equal(T.tuJudge(v, cfg, now + DAY + H), '', '예전 기록으로 바로 다시 안 켜짐');
  const e = { rows: good(), pend: [], open: {} }; T.tuJudge(e, cfg, now); e.rows.push(...[0, 1, 2, 3].map(i => lv(i, 1))); assert.match(T.tuJudge(e, cfg, now + DAY), /↩/, '4번이면 15회 전이라도');
});

const bars = f => Array.from({ length: 70 }, (_, i) => { const [h, l, c] = f(i); return { t: T0 + i * 60e3, o: 1000, h, l, c }; });
test('🎯 채점: 같은 1분봉 · 비용 뺌 · 원래 목표 뒤 손절 = 역전 손실 · 같은 봉 충돌은 손절', () => {
  const p = { id: 'a', m: 'KRW-AAA', md: 'live', from: T0, tm: 60, e: 1000, s: 0.8, rt: 0.18, o: 1, u: 1.3, by: 'x' };
  const a = T.tuGrade(p, bars(i => i < 5 ? [1003, 999, 1002] : [1011, 1001, 1008])); assert.equal(a.o.w, 'target'); assert.equal(a.o.n, 0.82); assert.equal(a.o.h, 1); assert.equal(a.u.h, 0);
  const b = T.tuGrade(p, bars(() => [1020, 990, 1000])); assert.equal(b.o.w, 'stop'); assert.equal(b.u.w, 'stop'); assert.equal(b.o.n, -0.98); assert.equal(b.rv, undefined);
  const r = T.tuGrade(p, bars(i => i < 5 ? [1003, 999, 1002] : i === 5 ? [1010.5, 1001, 1009] : [1002, 980, 985])); assert.equal(r.o.h, 1); assert.ok(r.u.n < 0, JSON.stringify(r)); assert.equal(r.rv, 1);
  assert.equal(T.tuGrade(p, []), null);
});

test('🎯 엔진: 연습은 주문 목표 그대로 · 실전이면 목표만 · 팔면 채점 줄 → 1분봉 채점 · 반려는 기록 안 함', async () => {
  mem.clear(); const said = [];
  class E { constructor() { this.cfg = cfg; this.st = {}; this.ui = { say: (w, t) => said.push([w, t]) }; }
    async propose(res) { this.st.pending = { id: res.id, name: '에이', price: 1000, scalp: true, stopPct: 0.8, targetPct: 1, krw: 9000, plan: res.plan }; return 'buy'; }
    closeAsk() { const p = this.st.pending; this.st.pending = null; return p; } rpClose() { return 'rp'; } rpTick() { return 'tick'; } }
  T.tuInstall(E); T.tuInstall(E); const e = new E();
  const res = (id, target) => ({ id, pick: pick(), plan: { stop_price: 992, target_price: 1010 }, guard: { team: { AGGR: { haiku: { target } } } } });
  await e.propose(res('p1', 1050)); let p = e.closeAsk('승인'); assert.equal(p.targetPct, 1); assert.equal(p.krw, 9000); assert.equal(p.plan.tu, undefined); assert.deepEqual([T.tuLoad().open.p1.o, T.tuLoad().open.p1.u], [1, 1.3]); assert.match(said.at(-1)[1], /연습 비교/);
  await e.propose(res('p2', 1050)); e.closeAsk('반려'); await e.propose(res('p3', null)); e.closeAsk('승인'); assert.deepEqual(Object.keys(T.tuLoad().open), ['p1']);
  assert.equal(e.rpClose({ id: 'p1', market: 'KRW-AAA', entry: 1000, initStop: 992, openedAt: T0, mode: 'live' }, { avg: 1010 }, T0 + H, 0.8), 'rp'); assert.equal(T.tuLoad().pend.length, 1); assert.equal(T.tuLoad().pend[0].act, 0.8);
  e.api = { candles: async () => bars(() => [1011, 1001, 1008]).map(b => ({ candle_date_time_kst: new Date(b.t + 9 * H).toISOString().slice(0, 19), opening_price: b.o, high_price: b.h, low_price: b.l, trade_price: b.c })) };
  assert.equal(await e.tuGradeOne(T0 + 30 * 60e3), null, '60분 전엔 안 셈'); const g = await e.tuGradeOne(T0 + 63 * 60e3); assert.equal(g.o.h, 1); assert.equal(T.tuLoad().rows.length, 1); assert.equal(T.tuLoad().pend.length, 0);
  assert.equal(e.rpTick(T0 + 2 * H), 'tick');
  T.tuSave({ ...T.tuLoad(), live: 1, lm: 'live', at: 1 }); await e.propose(res('p4', 1050)); p = e.closeAsk('승인'); assert.equal(p.targetPct, 1.3); assert.equal(p.stopPct, 0.8); assert.equal(p.krw, 9000); assert.equal(T.tuLoad().open.p4.lv, 1);
  e.cfg = { ...cfg, tgtUp: 'off' }; await e.propose(res('p5', 1050)); assert.equal(e.closeAsk('승인').targetPct, 1); assert.equal(T.tuLoad().open.p5, undefined);
  const x = T.tuIn(JSON.parse(JSON.stringify(T.tuSum(cfg)))); assert.equal(x.st, 'live'); assert.match(T.tuCard(x), /실전/); assert.equal(T.tuIn(null), null); assert.doesNotMatch(T.tuCard(T.tuIn({ no: ['<b>'], n: 1, l: [[1, '<i>', 1, 1, 1, 1, 0]] }), s => s.replace(/</g, '&lt;')), /<i>|<b><\/p/);
});

test('🎯 진짜 엔진: 연습이면 보유 목표 그대로 · 실전이면 목표만 올라감 (손절·금액 같음) · 다 팔면 채점 줄', async () => {
  mem.clear(); const { Engine } = await import('../../app/js/engine.js'); T.tuInstall(Engine);
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, autopsy: false, meetFloor: 'off', dupWait: 'off' });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.planReMeet = () => {};
  const pk = { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } };
  const buy = async target => { e.st.kill = false; e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.lastCycle = 0; e.st.lastEarly = 0;
    assert.equal(await e.propose({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', reason: 'ace', pick: { ...pk }, plan: { stop_price: 993, target_price: 1015 }, guard: { size_multiplier: 1, premortem: '', team: { AGGR: { approve: true, size_multiplier: 1, haiku: { verdict: 'modify', target } } } }, ace: { decision: 'BUY', confidence: 95 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} }), 'buy');
    return e.st.positions[0]; };
  const a = await buy(null), b = await buy(1050);
  assert.ok(a && b); assert.equal(+b.target.toFixed(4), +a.target.toFixed(4), '연습: 목표 그대로'); assert.ok(T.tuLoad().open[b.id], '기록 시작');
  T.tuSave({ ...T.tuLoad(), live: 1, lm: 'dry', at: 1 }); const c = await buy(1050);
  assert.ok(c.target > a.target * 1.003, `${a.target} → ${c.target}`); assert.ok(c.target / c.entry - 1 <= (a.target / a.entry - 1) * 1.3 + 1e-9 && c.target / c.entry - 1 <= 0.025 + 1e-9); assert.equal(+c.stop.toFixed(4), +a.stop.toFixed(4)); assert.equal(c.cost, a.cost);
  const n = T.tuLoad().pend.length; await e.close(c, 'target', c.target); assert.equal(T.tuLoad().pend.length, n + 1, '팔면 채점 줄'); assert.equal(T.tuLoad().pend.at(-1).lv, 1);
});
