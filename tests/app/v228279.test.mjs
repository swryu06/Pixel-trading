// v228.279 🛡 블리츠가드 · 스킬 6종 · 빠졌던 역할 · 2:2 동률 · 적중률 · 판 뒤 30분 · 감사 입력
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
process.env.GICHAN_AI_ENABLED = 'false';
const S = await import('../../app/js/store.js'), O = await import('../../app/js/meetone.js'), B = await import('../../app/js/blitzguard.js'), K = await import('../../app/js/meetskills.js'), A = await import('../../app/js/agents.js'), M = await import('../../app/js/meetcode.js'), AS = await import('../../app/js/acesign.js'), { Engine } = await import('../../app/js/engine.js');
await new Promise(r => setTimeout(r, 600));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), clean = () => { mem.clear(); M._mcReset(); O.cbReset(); O.moReset(); O.cmReset(); };
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55, stopPct: 0.9, stopMap: { rows: [{ stop: 0.9, pNoise20: 20 }] } }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 }, h4: { c4: [100, 100, 100, 100, 100, 101, 101, 102, 102, 103], d1: Array.from({ length: 20 }, (_, i) => [1005, 960 + i * 2]) }, cf: { mtf: 3 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (over = {}, c0 = {}) => { clean(); const said = [], calls = [], llm = { ready: true, ask: async q => { calls.push(q.who); return { json: {} }; } }, cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1, btcKimchi: 1 }, picks: [pickR(over)] }, btc50: true, btc15: 0, weights: {}, day: { trades: 0, realized: 0, startEquity: 1e6 }, today: '2027-01-02', needConf: 99, newsFetch: async () => { throw new Error('x'); }, ...c0 };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] }); return { r, said, calls, rows: O.moBook().rows, sw: O.moBook().sw }; };
const F = (over = {}, o = {}) => O.features4(pickR(over), { btcK: 1, ...o }), R0 = { spread: 0.05, bids: 1e9, orderKRW: 15000, bear: {} };
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-AAA', name: '에이', mode: 'live', qty: 13, entry: 1000, cost: 13000, stop: 990, initStop: 990, target: 1018, openedAt: Date.now() - 12 * 60e3, scalp: true, via: 'meet', maxPx: 1000, ai: { ml: 1, mo: 1, px: 1000, sg: 'SW_PB_MA' }, ...o });
const f1 = (p, px, o = {}) => ({ ...O.feat1(p, px, { cost: 0.18 }), r5: 0.2, ma: true, imb: 0.2, vx: 1, c1m: 0.1, btc5: 0, rng: 0.1, sp: 0.05, ...o }), sg = c => ({ signal_code: c, reason_tags: ['x'] });

test('1 블리츠가드: 등록 · 스캘핑만 · 걸리는 이유마다', () => {
  assert.deepEqual([B.BLITZ_GUARD.id, B.BLITZ_GUARD.key, B.BLITZ_GUARD.style, B.BLITZ_GUARD.ai], ['blitz_guard', 'BGRD', 'SCALP', 0]); const g = (o = {}, r = {}) => B.blitz_guard({ F: F(), R0: { ...R0, ...r }, r5: 0.4, btc15: 0, ...o })?.code ?? null;
  assert.equal(g(), null); assert.equal(g({ style: 'SWING' }), 'SWING_SHADOW'); assert.equal(g({}, { hv: '해킹' }), 'BAD_NEWS'); assert.equal(g({}, { spread: 0.4 }), 'SPREAD_WIDE'); assert.equal(g({}, { bids: 1 }), 'DEPTH_LOW'); assert.equal(g({}, { bear: { wall: { distPct: 0.2, x: 5 } } }), 'WALL_NEAR'); assert.equal(g({ r5: -0.5 }), 'MOMENTUM_WEAK'); assert.equal(g({ cool: true }), 'COOLDOWN'); assert.equal(g({ drift: 0.5 }), 'SLIPPAGE'); assert.equal(g({}, { spread: null }), 'SCHEMA_FAIL');
  assert.equal(O.blitzGuard, B.blitz_guard); assert.equal(B.risk_team({ F: F(), R0, r5: 0.4, btc15: 0 }), null); assert.equal(B.risk_team({ F: F({}, { regime: 'risk_off' }), R0, r5: 0, btc15: 0 }).code, 'REGIME_BLOCK');
});
test('1 새 직원: 이름 · 사무실 둘 · 직원표 · 직무표 · AI 명단엔 없음', async () => {
  const N = await import('../../app/js/names.js'), OF = await import('../../app/js/office.js'), PX = await import('../../app/js/officepx.js'), O3 = await import('../../app/js/office3d.js'), C = await import('../../app/js/crewnow.js'), JB = await import('../../app/js/jobs.js');
  assert.equal(N.nameOf('BGRD'), '도윤'); assert.ok(OF.AGENTS.BGRD && OF.layout(true).seats.BGRD && !OF.layout(false).seats.BGRD); assert.ok(PX.seatsOf().BGRD); assert.ok(O3.SEAT3.BGRD && O3.LOOK.BGRD); assert.ok(JB.JOBS.BGRD); const row = C.crewRows({ ...S.DEFAULT_SETTINGS, style: 'scalp' }).find(r => r.k === 'BGRD'); assert.match(row.how + row.where, /코드.*스캘핑/);
  assert.ok(!N.rosterKo().includes('도윤')); assert.equal(new Set(Object.entries(N.NAMES).filter(([k]) => !['ZEN', 'BLITZ', 'TARO_CODE'].includes(k)).map(([, v]) => v[0])).size, Object.keys(N.NAMES).length - 3);
});
test('1 회의 길: 스캘핑은 블리츠가드 → 승우 · 스윙은 리스크팀 → 승우 (v228.287 실전) · AI 0번', async () => {
  let a = await run(); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said)); const w = a.said.map(x => x[0]); assert.ok(w.lastIndexOf('BGRD') < w.lastIndexOf('ACE') && w.includes('BGRD')); assert.deepEqual(a.calls, []);
  const sw = { f: { ...pickR().f, macdTurn: 'golden' }, book: { imbalance: 0.1, spreadPct: 0.05 }, sf: { ...pickR().sf, m5: { ...pickR().sf.m5, ema20: 980 } } }; a = await run(sw); assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said.slice(-4))); assert.equal(a.r.style, 'SWING'); assert.equal(a.sw.length, 1); assert.ok(a.said.some(x => x[0] === 'BGRD' && /안전검사 통과/.test(x[1])));
});
test('2·3 네 명 한마디 · 2:2 는 안 삼/유지 · 토론 2턴 · 판정은 debate_arbiter', () => {
  const C = O.calls4(F()); assert.deepEqual(Object.keys(C), ['TARO', 'DIANA', 'NOVA', 'VIBE']); assert.ok(Object.values(C).every(c => typeof c.ok === 'boolean' && !/\d점/.test(c.why)));
  const t2 = { ...C, TARO: { ok: false, why: 'a' }, DIANA: { ok: false, why: 'b' } }, D = O.debate2(F(), t2, { sp: 0.9, tp: 1.8 }); assert.equal(D.bull.length, 2); assert.equal(D.bear.length, 2); assert.deepEqual([D.arb.tie, D.arb.verdict], [true, 'HOLD']); assert.equal(O.aceBuy({ ok: false, code: 'QUORUM' }, null, { primary: { suggested_style: 'SCALP' } }, {}).direction, 'HOLD');
  assert.deepEqual(K.debate_arbiter({ facts: { stop: false, invalid: false, recall: false }, yes: 4 }).tags, ['STOP_RR', 'SUPPORT_BROKEN', 'RECENT_LOSS']); assert.equal(K.debate_arbiter({ side: 'S', yes: 2 }).verdict, 'KEEP'); assert.equal(K.debate_arbiter({ side: 'S', yes: 1 }).verdict, null);
  const p = pos(), two = { ma: false, r5: -1, imb: -0.5 }, S1 = (f, c) => O.aceSell(p, f, [sg(c)], { krw: 13000 }); for (const c of ['JH_TREND_BREAK', 'JH_BTC_RISKOFF', 'JH_WALL_FLIP', 'JH_TTL_STALL']) assert.equal(S1(f1(p, 995, two), c).action, 'KEEP', c); let x = S1(f1(p, 1010, two), 'JH_WALL_FLIP'); assert.equal(x.action, 'KEEP'); assert.ok(x.stop > 990, '번 상태면 손절선은 올림');
  assert.equal(S1(f1(p, 995, { ...two, news: 'BLOCK_BAD_NEWS' }), 'JH_NEWS_RISK').action, 'EXIT_ALL', '큰 악재는 바로'); assert.equal(S1(f1(p, 995, { ...two, btc5: -0.5 }), 'JH_TREND_BREAK').action, 'EXIT_ALL');
});
test('4 진짜 엔진: 동률 유지인데 손절선은 오르고 · 안 내려감', async () => {
  clean(); const sells = [], e = new Engine(new Proxy({}, { get: () => () => {} })); Object.assign(e.cfg, S.DEFAULT_SETTINGS, { mode: 'live', style: 'scalp' }); const p = pos(); e.st.positions = [p]; e.broker = { sell: async () => { sells.push(1); return {}; } }; const f = f1(p, 1010, { ma: false, r5: -0.1, imb: -0.6 }), go = f => O.moSell(e, p, f.px, { f, S: [{ ...sg('JH_WALL_FLIP'), snapshot_ts: f.snapshot_ts }], now: f.snapshot_ts });
  await go(f); assert.deepEqual(sells, []); const s = p.stop; assert.ok(s > 1000); p.lastMeet = 0; await go(f1(p, 1004, { ma: false, r5: -0.1, imb: -0.6 })); assert.ok(p.stop >= s);
});
test('5 신호 코드 12개 · 기찬 AI 예산', () => {
  assert.deepEqual(O.SW_SIG.map(s => s.code).sort(), ['SW_BRK_VOL', 'SW_FLOW_IMB', 'SW_NEWS_CATALYST', 'SW_OVERSOLD_REV', 'SW_PB_MA', 'SW_REGIME_FLIP']); assert.deepEqual(Object.keys(O.JH_SIG).sort(), ['JH_BTC_RISKOFF', 'JH_MOM_FADE', 'JH_NEWS_RISK', 'JH_TREND_BREAK', 'JH_TTL_STALL', 'JH_WALL_FLIP']);
  const g = o => K.gichan_rss_budgeter({ enabled: true, kind: 'AMBIGUOUS', ...o }); assert.deepEqual([g().allow, g({ kind: 'HIGH_IMPACT_CANDIDATE' }).allow, g({ enabled: false }).why, g({ kind: 'CLEAR' }).why, g({ cached: true }).why, g({ used: 1 }).why], [true, true, 'AI_OFF', 'CLEAR', 'AI_CACHE', 'AI_BUDGET']);
});
test('6 스킬: 낡은 시세 · 같이 움직임 · 금액 · 손익 원인 · 모두 연결됨', async () => {
  const n = Date.now(); assert.deepEqual([K.stale_snapshot_seal({ ts: n, now: n }).ok, K.stale_snapshot_seal({ ts: n - 91e3, now: n }).code, K.stale_snapshot_seal({ now: n }).ok, K.stale_snapshot_seal({ ts: n + 5e3, now: n }).ok], [true, 'STALE_SNAPSHOT', false, false]);
  assert.deepEqual([K.correlation_cluster_check({ n: 1 }).ok, K.correlation_cluster_check({ n: 2, names: ['B', 'C'] }).code, K.correlation_cluster_check(null).ok], [true, 'CLUSTER', true]);
  const o = K.order_feasibility_guard; assert.deepEqual([o({ krw: 5990 }).ok, o({ krw: 6000, stopPct: 1.2 }).ok, o({ side: 'S', krw: 11000, stop: 990, px: 1000, part: 0.5 }).code, o({ side: 'S', krw: 13000, stop: 990, px: 1000, part: 0.5 }).ok, o({ side: 'S', krw: 100 }).ok], [false, true, 'MIN_ORDER', true, true]);
  assert.deepEqual([K.audit_attribution({ sig: -1, mgmt: 0.2, drag: -0.1, net: -0.9 }).cause, K.audit_attribution({ sig: 0.1, mgmt: -0.5, drag: -0.1, net: -0.5 }).cause, K.audit_attribution({})], ['SIGNAL', 'MGMT', null]);
  const src = ['meetone', 'meetline', 'gichan'].map(f => read(`app/js/${f}.js`).replace(/^import.*$/gm, '').replace(/^\s*\/\/.*$/gm, '')).join('\n'); for (const k of ['stale_snapshot_seal', 'correlation_cluster_check', 'gichan_rss_budgeter', 'debate_arbiter', 'order_feasibility_guard', 'audit_attribution', 'blitz_guard', 'risk_team']) assert.match(src, new RegExp(k + '\\('), k);
  clean(); const e = { cfg: { mode: 'dry' }, st: { positions: [{ market: 'KRW-B' }, { market: 'KRW-C' }] }, api: {} }; const bars = Array.from({ length: 30 }, (_, i) => ({ t: new Date(Math.floor(n / 300e3) * 300e3 - (30 - i) * 300e3 + 9 * 3600e3).toISOString(), close: 100 + Math.sin(i) * 3, open: 100, high: 104, low: 96, volume: 1 })); const H = await AS.sameHeld('KRW-AAA', { eng: e, barsOf: () => bars, now: n }); assert.equal(K.correlation_cluster_check(H).ok, false, JSON.stringify(H));
});
test('빠졌던 역할: 볼린저 · 큰손 · 김프 · 선물 과열 · 모르면 안 막음', () => {
  const c = (o, k) => O.calls4(F(o))[k], t = o => ({ tape: { ...pickR().tape, ...o } }); assert.ok(Object.values(O.calls4(F())).every(x => x.ok)); assert.match(c({}, 'TARO').why, /볼린저 70%/);
  const hot = { mx: { ...pickR().mx, bb: 1.1 }, sf: { ...pickR().sf, m5: { ...pickR().sf.m5, rsi14: 74 } } }; assert.equal(c(hot, 'TARO').ok, false); assert.equal(c({ mx: { ...pickR().mx, bb: 1.1 } }, 'TARO').ok, true, '밴드 위라도 RSI 가 안 높으면 돌파');
  assert.equal(c(t({ whaleN: 3, whaleSell: 3e7, whaleBuy: 1e7 }), 'DIANA').ok, false); assert.equal(c(t({ whaleN: 3, whaleSell: 1e7, whaleBuy: 3e7 }), 'DIANA').ok, true); assert.equal(c({ kimchi: 2.6 }, 'DIANA').ok, false); assert.equal(c({ kimchi: 2 }, 'DIANA').ok, true);
  assert.equal(c({ tape: { buyPct1: 40, paceX: 2 }, sf: { ...pickR().sf, value5mVsAvg: 0.5 } }, 'DIANA').ok, true, '체결 속도도 근거'); assert.equal(c({ deriv: { fundingPct: 0.12 } }, 'VIBE').ok, false); assert.equal(c({ deriv: { fundingPct: 0.06, oiChg4hPct: 5 } }, 'VIBE').ok, false); assert.equal(c({ deriv: { fundingPct: 0.06 } }, 'VIBE').ok, true); assert.equal(c({ deriv: null }, 'VIBE').ok, true);
});
test('적중률 · 판 뒤 30분 · 감사 입력 · 밤 9시 한 번', () => {
  clean(); const t = Date.parse('2027-01-02T10:00:00Z'), e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, st: { positions: [] }, polls: [], ui: { say: (w, x) => said.push([w, x]) } }, said = [], tk = (n, px) => { e.polls = [{ at: n, px }]; O.moTick(e, n); };
  O.moAdd([{ side: 'B', m: 'KRW-B', final_action: 'BUY', px: 100, calls: { TARO: 1, DIANA: 1, NOVA: 1, VIBE: 0 } }], t); S.save('journal', [{ pid: 'a', market: 'KRW-B', at: new Date(t).toISOString(), exit: 100, pct: -1, why: 'meetsell', mode: 'live', ai: { mo: 1 } }, { pid: 'b', market: 'KRW-B', at: new Date(t).toISOString(), exit: 100, pct: -1, why: 'stop', mode: 'live', ai: {} }]);
  tk(t + 60e3, { 'KRW-B': 100 }); assert.equal(O.moBook().ps.length, 1, '유진 거래는 안 셈'); tk(t + 31 * 60e3, { 'KRW-B': 102 }); assert.deepEqual(O.afterStat(), [{ w: 'meetsell', n: 1, up: 1, y: 2 }]); tk(t + 61 * 60e3, { 'KRW-B': 102 }); const C = Object.fromEntries(O.callStat().map(c => [c.k, c])); assert.equal(C.TARO.hit, 100); assert.equal(C.VIBE.hit, 0); assert.match(O.moCard({ ...S.DEFAULT_SETTINGS, style: 'scalp' }), /4명 적중률[\s\S]*판 뒤 30분/);
  assert.equal(said.length, 0); const n9 = Date.parse('2027-01-02T12:01:00Z'); tk(n9, {}); tk(n9 + 60e3, {}); assert.deepEqual(said.map(x => x[0]), ['CONS', 'AGGR']); assert.match(said[1][1], /스윙 가상 0\/30건/); const A1 = O.auditInput(); assert.equal(A1.swing.ready, false); assert.ok('reject' in A1 && 'throttle' in A1);
});
