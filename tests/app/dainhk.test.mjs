// 📝 v228.39 다인 계획 Haiku 깊게 그림자 (실전 코드 · 기록만 · 채점 · 자동 전환 · 되돌림 · 하루 1,000원)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const H = await import('../../app/js/dainhk.js');
const D = await import('../../app/js/dainplan.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 회의 (가짜 AI · dainplan.test 와 같은 장면) ─────────────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '밀리면', risk_codes: [], risk_evidence: '', summary: '산다' };
const HK = { decision: 'BUY', confidence: 70, entry: 1000, stop: 980, target: 1045, size: 0.5, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: 'Haiku 계획' };
// hk: Haiku 다인 답 (함수면 Promise 를 직접 돌려줄 수 있음)
function fakeLLM(script, picks, { hk = null, ready = true } = {}) {
  const calls = [], reqs = [];
  return {
    calls, reqs, ready,
    async ask(q) {
      const { who } = q; calls.push(q.bill || who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'INSP' && q.bill === 'INSPH') { if (typeof hk === 'function') return hk(q); j = hk; }
      else if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 30000, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0, aiSide: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const risk = () => ({ AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] });
const reset = () => { mem.clear(); H.dhDeps({ brake: () => 'healthy', online: () => true, timeoutMs: () => 0 }); };
const meet = async (cfg = {}, o = {}, extra = {}) => { const P = [pick('KRW-AAA', '에이', 1000)]; const llm = fakeLLM(risk(), P, o), w = io(); const r = await A.runResearch(llm, ctx(P, cfg, extra), w); return { r, llm, w }; };

test('👻 그림자: 실전 계획은 코드 그대로 (Haiku 답이 달라도) · Haiku 는 깊게 · INSPH 장부 · 곁 일 몫 · 쌍 기록', async () => {
  reset();
  const off = await meet({ dainHk: 'off' });
  assert.ok(!off.llm.calls.includes('INSPH'), '끔이면 안 부름');
  reset();
  const { r, llm } = await meet({}, { hk: { ...HK } });
  await A.dhShadowWait();
  assert.equal(S.DEFAULT_SETTINGS.dainHk, 'shadow');
  assert.ok(llm.calls.includes('INSPH'));
  const q = llm.reqs.find(x => x.bill === 'INSPH');
  assert.equal(q.model, D.DP.haiku); assert.equal(q.effort, D.DP.dhEffort); assert.equal(q.effort, 'high', '📝 v228.87 다인은 깊게 그대로'); assert.equal(q.think, D.DP.think); assert.equal(q.maxTokens, 10000, '다인은 그대로 (v228.85 빼기)'); assert.equal(q.maxTokens, D.DP.dhMaxTokens); assert.equal(q.side, true); assert.equal(q.who, 'INSP');
  assert.match(q.user, /성안 코드 계산표/); assert.ok(q.schema?.properties?.decision, '같은 답 모양');
  assert.equal(r.plan.stop_price, off.r.plan.stop_price, '실전 손절은 코드'); assert.equal(r.plan.target_price, off.r.plan.target_price);
  assert.equal(r.decision, off.r.decision); assert.equal(r.zo.dp, 'c'); assert.equal(r.zen.code, 1);
  const L = H.dhLog(); assert.equal(L.length, 1);
  assert.equal(L[0].live, 'code'); assert.equal(L[0].m, 'KRW-AAA'); assert.equal(L[0].px, 1000);
  assert.equal(L[0].c.s, off.r.plan.stop_price); assert.equal(L[0].h.s, 980); assert.equal(L[0].h.t, 1045); assert.equal(L[0].h.z, 0.5); assert.equal(L[0].h.f, 70); assert.equal(L[0].h.d, 'BUY');
});

test('⏱ 그림자는 회의를 안 막음 · 답이 안 오면 시간 초과로 기록만', async () => {
  reset(); H.dhDeps({ timeoutMs: () => 40 });
  let resolve; const never = new Promise(r => { resolve = r; });
  const t0 = Date.now();
  const { r } = await meet({}, { hk: () => never });
  assert.equal(r.decision, 'BUY', '회의는 끝까지 (Haiku 답 없이)');
  assert.equal(A.dhFlyN(), 1, '아직 날아가는 중');
  assert.equal(H.dhLog()[0].h, null);
  await A.dhShadowWait();
  assert.ok(Date.now() - t0 < 5000);
  assert.equal(A.dhFlyN(), 0); assert.match(H.dhLog()[0].h.err, /시간 초과/);
  resolve({ json: HK }); // 늦은 답은 무시
  // 오류도 회의를 안 막음
  reset();
  const e = await meet({}, { hk: async () => { throw new Error('과부하'); } });
  await A.dhShadowWait();
  assert.equal(e.r.decision, 'BUY'); assert.match(H.dhLog()[0].h.err, /과부하/);
});

test('💸 하루 1,000원 · 예산 · 곁 일 몫 · 🛑 브레이커 · 키 없음 · 오프라인 → 안 부름', async () => {
  const day = H.dhDay(Date.now());
  reset(); S.save('aicost', { [day]: { INSPH: 1000 } });
  let m = await meet({}, { hk: HK }); await A.dhShadowWait();
  assert.ok(!m.llm.calls.includes('INSPH')); assert.equal(H.dhLog().length, 0);
  reset(); S.save('aicost', { [day]: { INSPH: 999 } });
  m = await meet({}, { hk: HK }); await A.dhShadowWait(); assert.ok(m.llm.calls.includes('INSPH'), '999원이면 부름');
  reset(); H.dhDeps({ brake: () => 'constrained' });
  m = await meet({}, { hk: HK }); assert.ok(!m.llm.calls.includes('INSPH'), '브레이커');
  reset(); H.dhDeps({ brake: () => 'steering' });
  m = await meet({}, { hk: HK }); assert.ok(!m.llm.calls.includes('INSPH'), '브레이커 주의도');
  reset(); H.dhDeps({ online: () => false });
  m = await meet({}, { hk: HK }); assert.ok(!m.llm.calls.includes('INSPH'), '오프라인');
  reset();
  m = await meet({}, { hk: HK, ready: false }); assert.ok(!m.llm.calls.includes('INSPH'), '키 없음');
  reset();
  m = await meet({}, { hk: HK }, { day: { trades: 0, realized: 0, aiKRW: 0, aiSide: 7500 } }); assert.ok(!m.llm.calls.includes('INSPH'), '곁 일 몫 (예산 25%)');
  const cfg = { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 30000 };
  assert.equal(H.dhSkip({ cfg, day: { aiKRW: 30000 }, keyOk: true, cost: 0 }), '오늘 AI 예산 다 씀');
  assert.match(H.dhSkip({ cfg, day: {}, keyOk: true, cost: 1000 }), /1,000원 다 씀/);
  assert.equal(H.dhSkip({ cfg, day: {}, keyOk: true, cost: 0, fly: H.DH.maxFly }), '이미 부르는 중');
  assert.equal(H.dhSkip({ cfg: { ...cfg, dainHk: 'off' }, keyOk: true }), '끔');
  assert.equal(H.dhSkip({ cfg, day: {}, keyOk: true, cost: 0 }), '');
});

test('⚙ on: 늘 Haiku 실전 (실패하면 코드) · dainAi(Sonnet) 켜면 그게 이김', async () => {
  reset();
  let { r, llm } = await meet({ dainHk: 'on' }, { hk: { ...HK } });
  assert.equal(r.plan.stop_price, 980, 'Haiku 손절이 실전'); assert.equal(r.zo.dp, 'h');
  assert.equal(llm.calls.filter(w => w === 'INSPH').length, 1, '그림자를 따로 또 부르지 않음');
  { const q = llm.reqs.find(x => x.bill === 'INSPH'); assert.deepEqual([q.model, q.effort, q.think, q.maxTokens, q.timeoutMs, q.side], ['claude-haiku-5-5', 'high', 'adaptive', 10000, 120e3, undefined], '⏱ v228.85 다인 실전 Haiku 요청은 v228.84 그대로 (다인은 빼기)'); }
  const L = H.dhLog(); assert.equal(L.at(-1).live, 'hk'); assert.equal(L.at(-1).h.s, 980); assert.ok(L.at(-1).c.s > 0, '코드 쪽도 같이 기록');
  reset();
  ({ r } = await meet({ dainHk: 'on' }, { hk: async () => { throw new Error('과부하'); } }));
  assert.equal(r.zo.dp, 'c', 'Haiku 실패 → 코드 계획');
  reset();
  const P = [pick('KRW-AAA', '에이', 1000)];
  const l2 = fakeLLM({ ...risk(), INSP: [{ ...HK, stop: 975 }] }, P, { hk: HK });
  const r2 = await A.runResearch(l2, ctx(P, { dainAi: true, dainHk: 'on' }), io());
  await A.dhShadowWait();
  assert.ok(!l2.calls.includes('INSPH')); assert.ok(l2.calls.includes('INSP')); assert.equal(r2.plan.stop_price, 975);
  assert.equal(H.dhMode({ dainAi: true, dainHk: 'on' }), 'ai');
});

// ── 채점 (같은 진입 · 미래 안 봄 · 비용) ───────────────────────────────────
const bar = (t, o, h, l, c) => ({ t, open: o, high: h, low: l, close: c });
test('📈 채점: 회의 뒤 끝난 봉만 · 손절 먼저 · 왕복 0.18% · 크기 곱함 · 관망 0 · 대기 체결', () => {
  assert.equal(H.RT, 0.18);
  const at = 1_000_000_000_000, M = 5 * 60e3;
  const C = { d: 'BUY', s: 990, t: 1020, z: 1 }, Hk = { d: 'BUY', s: 980, t: 1010, z: 0.5 };
  const cs = [bar(at - M, 1000, 1100, 900, 1000) /* 회의 전 봉: 미래·과거 섞이면 안 됨 */, bar(at, 1000, 1012, 995, 1005), bar(at + M, 1005, 1008, 985, 990), bar(at + 2 * M, 990, 1030, 989, 1025)];
  const w = H.dhBars(cs, at, at + 3 * M);
  assert.equal(w.length, 3); assert.equal(w[0].t, at);
  assert.equal(H.dhSim(C, 1000, w), -1.18, '코드: 두 번째 봉에서 손절 990 → −1% − 0.18');
  assert.equal(H.dhSim(Hk, 1000, w), +((1 - 0.18) * 0.5).toFixed(3), 'Haiku: 첫 봉 목표 1010 (+1%) × 0.5');
  // 한 봉에서 둘 다 닿으면 손절 먼저
  assert.equal(H.dhSim({ d: 'BUY', s: 996, t: 1011, z: 1 }, 1000, [bar(at, 1000, 1020, 990, 1000)]), -0.58);
  // 창 끝 안 끝난 봉은 안 봄 (미래)
  assert.equal(H.dhBars(cs, at, at + 2 * M + 1).length, 2);
  // 아무것도 안 닿으면 마지막 종가
  assert.equal(H.dhSim({ d: 'BUY', s: 900, t: 1100, z: 1 }, 1000, w.slice(0, 2)), -1.18);
  assert.equal(H.dhSim({ d: 'HOLD' }, 1000, w), 0);
  // 대기: 저가가 대기 값에 닿은 봉부터
  assert.equal(H.dhSim({ d: 'WAIT', e: 980, s: 970, t: 1000, z: 1 }, 1000, w), 0, '안 닿음 → 안 삼');
  assert.equal(H.dhSim({ d: 'WAIT', e: 990, s: 980, t: 1020, z: 1 }, 1000, w), +((1020 / 990 - 1) * 100 - 0.18).toFixed(3));
  // 같은 진입: 둘 다 회의 가격 px
  const row = { at, px: 1000, c: C, h: Hk, m: 'KRW-A', mno: 3 };
  const x = H.dhScoreRow(row, cs, { end: at + 3 * M, real: 0 });
  assert.deepEqual([x.cr, x.hr], [-1.18, 0.41]);
});

test('⏳ 채점 창: 산 회의는 거래가 닫힐 때까지 · 보유 중이면 기다림 · 안 산 후보는 60분', async () => {
  const at = Date.parse('2026-12-20T00:00:00Z'), row = { at, m: 'KRW-A', mno: 7 };
  assert.equal(H.dhWindow(row, [], at + 30 * 60e3), null, '60분 전');
  assert.deepEqual(H.dhWindow(row, [], at + 70 * 60e3), { end: at + 60 * 60e3, real: 0 });
  assert.equal(H.dhWindow(row, [], at + 70 * 60e3, [{ mno: 7, market: 'KRW-A' }]), null, '아직 보유');
  const tr = [{ mno: 7, market: 'KRW-A', at: new Date(at + 150 * 60e3).toISOString(), pnl: 10 }, { mno: 7, market: 'KRW-B', at: new Date(at + 10 * 60e3).toISOString() }];
  assert.deepEqual(H.dhWindow(row, tr, at + 200 * 60e3), { end: at + 150 * 60e3, real: 1 });
  // dhScore: api 봉 (KST 글자) → 채점 · 회의 전 봉 무시
  reset();
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ').replace(' ', 'T');
  const C = { d: 'BUY', s: 990, t: 1020, z: 1 }, Hk = { d: 'HOLD', s: 990, t: 1020, z: 1 };
  H.dhAdd({ at, mno: 1, m: 'KRW-A', px: 1000, live: 'code', c: C, h: Hk });
  const candles = [...Array(13)].map((_, i) => ({ candle_date_time_kst: kst(at + (i - 1) * 5 * 60e3), opening_price: 1000, high_price: i === 0 ? 2000 : 1001, low_price: i === 0 ? 500 : 999, trade_price: 1000 }));
  const n = await H.dhScore({ candles: async () => candles }, [], at + 70 * 60e3);
  assert.equal(n, 1);
  const sc = H.dhLog()[0].sc; assert.equal(sc.cr, -0.18, '회의 전 봉(2000·500)은 안 봄 · 비용만'); assert.equal(sc.hr, 0); assert.equal(sc.n, 12);
});

test('🏁 v228.39 검사: 채점이 봉을 기다리는 사이 dhFill·dhAdd 가 쓴 건 안 지워짐 · 오래된 줄은 닫음', async () => {
  reset();
  const at = Date.parse('2026-12-20T00:00:00Z');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const C = { d: 'BUY', s: 990, t: 1020, z: 1 };
  const old = H.dhAdd({ at: at - 20 * 3600e3, mno: 9, m: 'KRW-Z', px: 1000, live: 'code', c: C, h: null }); // 17시간 넘음
  H.dhAdd({ at, mno: 1, m: 'KRW-A', px: 1000, live: 'code', c: C, h: { d: 'HOLD', z: 1 } });
  const id2 = H.dhAdd({ at: at + 60 * 60e3, mno: 2, m: 'KRW-B', px: 1000, live: 'code', c: C, h: null }); // Haiku 날아가는 중
  const candles = [...Array(14)].map((_, i) => ({ candle_date_time_kst: kst(at + i * 5 * 60e3), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000 }));
  let go; const gate = new Promise(r => { go = r; });
  const api = { candles: async () => { await gate; return candles; } };
  const p = H.dhScore(api, [], at + 70 * 60e3);
  await new Promise(r => setTimeout(r, 0));
  // 기다리는 사이: Haiku 답 도착 + 새 회의 쌍
  assert.ok(H.dhFill(id2, { d: 'BUY', s: 980, t: 1030, z: 1 }));
  const id3 = H.dhAdd({ at: at + 70 * 60e3, mno: 3, m: 'KRW-C', px: 1000, live: 'code', c: C, h: null });
  go();
  assert.equal(await p, 1);
  const L = H.dhLog(), g = id => L.find(r => r.id === id);
  assert.equal(L.length, 4, '새 줄 안 지워짐');
  assert.deepEqual(g(id2).h, { d: 'BUY', s: 980, t: 1030, z: 1 }, 'Haiku 답 안 지워짐');
  assert.equal(g(id2).sc, undefined); assert.ok(g(id3)); assert.equal(g(id3).sc, undefined);
  assert.equal(L.find(r => r.mno === 1).sc.cr, -0.18, '채점은 합쳐짐');
  assert.equal(g(old).sc, null, '오래된 줄은 닫음');
});

test('🏁 v228.39 검사: 대기 계획이 손절 아래 갭으로 체결 → 바로 손절 (빼지 않음)', () => {
  const at = 1_000_000_000_000, M = 5 * 60e3;
  const w = [bar(at, 1000, 1001, 996, 997), bar(at + M, 985, 986, 970, 975)];
  assert.equal(H.dhSim({ d: 'WAIT', e: 995, s: 990, t: 1010, z: 1 }, 1000, w), -0.18);
  assert.equal(H.dhSim({ d: 'WAIT', e: 995, s: 990, t: 1010, z: 0.5 }, 1000, w), -0.09);
  // 손절과 같은 값에서 열려도 손절
  assert.equal(H.dhSim({ d: 'WAIT', e: 995, s: 985, t: 1010, z: 1 }, 1000, w), -0.18);
  // 쌍 채점도 됨 (Haiku 손실이 빠지지 않음)
  const x = H.dhScoreRow({ at, px: 1000, c: { d: 'BUY', s: 900, t: 1100, z: 1 }, h: { d: 'WAIT', e: 995, s: 990, t: 1010, z: 1 } }, w, { end: at + 2 * M, real: 0 });
  assert.ok(x); assert.equal(x.hr, -0.18);
});

// ── 자동 전환 · 되돌림 ──────────────────────────────────────────────────────
const fill = (rows, t0 = Date.parse('2026-12-01T00:00:00Z')) => { S.save(H.DH.log, rows.map((x, i) => ({ id: `${i}`, at: t0 + i * 3600e3, m: 'KRW-A', mno: i + 1, live: x.live || 'code', c: {}, h: {}, sc: { cr: x.c, hr: x.h, real: x.real ? 1 : 0 } }))); };
test('🧠 자동 전환: 20쌍↑ · 평균 더 높고 · 다른 쌍 55%↑ 이김 (한 번만 말함)', () => {
  reset();
  const cfg = { ...S.DEFAULT_SETTINGS };
  const now = Date.parse('2026-12-10T00:00:00Z');
  fill([...Array(19)].map((_, i) => ({ c: 0, h: i < 12 ? 0.5 : -0.2 })));
  assert.equal(H.dhTick(cfg, now), null, '19쌍은 아직');
  fill([...Array(20)].map((_, i) => ({ c: 0, h: i < 10 ? 0.5 : -0.2 })));
  assert.equal(H.dhStats().winPct, 50); assert.equal(H.dhTick(cfg, now), null, '평균은 높아도 50% 승률은 안 됨');
  fill([...Array(20)].map((_, i) => ({ c: 0.1, h: i < 11 ? 0.11 : -0.5 })));
  assert.ok(H.dhStats().h < H.dhStats().c); assert.equal(H.dhTick(cfg, now), null, '55% 이겨도 평균이 낮으면 안 됨');
  fill([...Array(20)].map((_, i) => ({ c: 0, h: i < 11 ? 0.5 : i < 15 ? -0.2 : 0 })));
  const g = H.dhStats(); assert.equal(g.n, 20); assert.equal(g.diff, 15); assert.ok(g.win / g.diff >= 0.55);
  assert.equal(H.dhLive(cfg, now), false);
  const t = H.dhTick(cfg, now);
  assert.match(t.say, /🧠 Haiku 계획이 코드보다 나아 실전 전환/);
  assert.equal(H.dhLive(cfg, now), true); assert.equal(H.dhTick(cfg, now + 1), null, '한 번만');
  assert.match(H.dhLine(cfg, now), /^📝 다인 Haiku 그림자 20쌍 · Haiku \+[\d.]+% vs 코드 0% · 🧠 실전 Haiku/);
  // ⚙ off·dainAi 면 전환 안 씀
  assert.equal(H.dhLive({ ...cfg, dainHk: 'off' }, now), false); assert.equal(H.dhLive({ ...cfg, dainAi: true }, now), false);
  assert.equal(H.dhLive({ ...cfg, dainHk: 'on' }, now), true);
});

test('↩ 자동 되돌림: 전환 뒤 Haiku 로 산 15번 합 < 코드 그림자 합 → 3일 코드 → 그 뒤 쌍만 다시', () => {
  reset();
  const cfg = { ...S.DEFAULT_SETTINGS }, t0 = Date.parse('2026-12-01T00:00:00Z');
  S.save(H.DH.st, { ph: 'promoted', at: t0 });
  fill([...Array(14)].map(() => ({ live: 'hk', real: 1, c: 0.2, h: -0.3 })));
  const now = t0 + 30 * 3600e3;
  assert.equal(H.dhTick(cfg, now), null, '14번은 아직');
  fill([...Array(15)].map(() => ({ live: 'hk', real: 1, c: 0.2, h: -0.3 })).concat([...Array(5)].map(() => ({ live: 'hk', real: 0, c: -5, h: 5 }))));
  const t = H.dhTick(cfg, now);
  assert.match(t.say, /3일 코드 계획으로 돌아가요/);
  assert.equal(H.dhPhase(H.dhState(), now), 'rest'); assert.equal(H.dhLive(cfg, now), false);
  assert.match(H.dhLine(cfg, now), /↩ 코드로 쉼/);
  assert.equal(H.dhTick(cfg, now + 1), null, '한 번만');
  // 3일 뒤 → 그림자 · 그 뒤 쌍만 셈 (예전 좋은 쌍으로 바로 다시 전환 안 됨)
  const later = now + 3 * 86400e3 + 1;
  fill([...Array(25)].map(() => ({ c: 0, h: 1 })));
  assert.equal(H.dhTick(cfg, later), null);
  assert.equal(H.dhPhase(H.dhState(), later), 'shadow'); assert.equal(H.dhStats(H.dhLog(), { from: H.dhState().from }).n, 0);
  // 합이 같거나 나으면 그대로
  reset(); S.save(H.DH.st, { ph: 'promoted', at: t0 });
  fill([...Array(15)].map(() => ({ live: 'hk', real: 1, c: 0.2, h: 0.2 })));
  assert.equal(H.dhTick(cfg, now), null); assert.equal(H.dhLive(cfg, now), true);
});

test('⚙ 설정 칸 네 곳 · 📋 한 줄 · 💾 백업 열쇠 · 채점 연결 · 엔진 안 건드림', async () => {
  const su = read('app/js/settingsui.js'), html = read('app/index.html'), main = read('app/js/main.js'), st = read('app/js/store.js');
  const row = su.match(/dainHk: \['crew', '([^']+)', '([^']+)'\]/); assert.ok(row);
  assert.ok(row[1].length <= 24 && row[2].length <= 40, `${row[1].length} ${row[2].length}`);
  assert.match(html, /<select name="dainHk"><option value="shadow">/); assert.match(html, /<option value="on">/); assert.match(html, /<option value="off">끔/);
  assert.match(main, /f\.elements\.dainHk\.value = \['on', 'off'\]\.includes\(c\.dainHk\) \? c\.dainHk : 'shadow'/);
  assert.match(main, /c\.dainHk = \['on', 'off'\]\.includes\(f\.elements\.dainHk\.value\)/);
  assert.match(main, /dhHtml\(engine\.cfg, Date\.now\(\)\)/); assert.match(main, /dhDeps\(\{ brake: \(\) => engine\.brakeLevel/);
  assert.match(st, /dainHk: 'shadow',/);
  assert.ok(B.LEVER_KEYS.includes('dainHkSt') && B.LEVER_KEYS.includes('dainHkLog'));
  assert.match(read('app/js/journal.js'), /await dhScore\(api, trades\(\), now, load\('state', \{\}\)\?\.positions \|\| \[\]\)/);
  assert.ok(!/dainhk|dhScore|dhTick/.test(read('app/js/engine.js')), 'engine.js 안 건드림');
  reset();
  assert.match(H.dhLine({ ...S.DEFAULT_SETTINGS }), /^📝 다인 Haiku 그림자 0쌍 · Haiku — vs 코드 — · 그림자/);
  assert.match(H.dhLine({ dainHk: 'off' }), /끔/); assert.match(H.dhLine({ dainAi: true }), /Sonnet/);
  assert.match(H.dhHtml({}), /<p class="note dainhk">/);
  assert.equal((await import('../../app/js/names.js')).nameOf('INSPH'), '다인 Haiku 계획');
});
