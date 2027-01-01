// 👯 v228.x 한 회의에서 2개 사기: 다른 테마 · 테마 모르면 30분 상관 < 0.7 · ×0.5 · ai.two · 하루 12번 · 1번째 산 뒤에만 · 자동 쉼 · 카드 · ⚙ 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const MTm = await import('../../app/js/meettwo.js');
const A = await import('../../app/js/agents.js');
const AMm = await import('../../app/js/acemore.js');
const R = await import('../../app/js/rsoft.js');
const PB = await import('../../app/js/proofboard.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { MT } = MTm;
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const MAP = { t: { 'layer-1': { at: 1, s: ['AAA', 'CCC'] }, 'meme-token': { at: 1, s: ['BBB'] }, gaming: { at: 1, s: ['CCC'] } }, f: {} };
const setMap = m => mem.set('pt.themeMap', JSON.stringify(m));
// 1분 시세: a 는 지그재그 · b 는 같은 모양(상관 1) 또는 반대(상관 −1)
const polls = (now, n, same) => Array.from({ length: n }, (_, i) => { const z = i % 2 ? 1.002 : 0.999 + (i % 3) * 0.0005; return { at: now - (n - 1 - i) * MIN, px: { 'KRW-AAA': 1000 * z, 'KRW-BBB': 50 * (same ? z : 2 - z) } }; });

test('다른 테마 (순수): 겹치는 테마면 안 됨 · 다르면 됨 · 테마 모르면 30분 상관 < 0.7 · 자료 모자라면 안 됨', () => {
  assert.deepEqual(MTm.mtThemes('KRW-CCC', MAP).sort(), ['gaming', 'layer-1']);
  assert.equal(MTm.mtDiff('KRW-AAA', 'KRW-CCC', { map: MAP }).ok, false);
  assert.match(MTm.mtDiff('KRW-AAA', 'KRW-CCC', { map: MAP }).why, /같은 테마/);
  assert.deepEqual([MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: MAP }).ok, MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: MAP }).how], [true, 'theme']);
  assert.equal(MTm.mtDiff('KRW-AAA', 'KRW-AAA', { map: MAP }).ok, false, '같은 코인');
  const now = T0, P1 = polls(now, 31, true), P2 = polls(now, 31, false);
  assert.ok(MTm.mtCorr('KRW-AAA', 'KRW-BBB', P1, now).r > 0.99);
  assert.ok(MTm.mtCorr('KRW-AAA', 'KRW-BBB', P2, now).r < -0.9);
  const hi = MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: null, polls: P1, now }), lo = MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: null, polls: P2, now });
  assert.deepEqual([hi.ok, hi.how], [false, 'corr']); assert.match(hi.why, /상관 1 ≥ 0\.7|상관 0\.9\d+ ≥ 0\.7/);
  assert.deepEqual([lo.ok, lo.how], [true, 'corr']);
  assert.equal(MTm.mtCorr('KRW-AAA', 'KRW-BBB', polls(now, 8, false), now), null, '10개 미만');
  assert.equal(MTm.mtCorr('KRW-AAA', 'KRW-BBB', polls(now - 40 * MIN, 31, false), now), null, '30분 넘은 시세는 안 씀');
  const few = MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: null, polls: [], now }); assert.equal(few.ok, false); assert.equal(few.r, undefined); assert.match(few.why, /자료 모자람/);
  // 한쪽만 테마를 알면 상관으로
  assert.equal(MTm.mtDiff('KRW-AAA', 'KRW-BBB', { map: { t: { x: { s: ['AAA'] } } }, polls: P2, now }).how, 'corr');
});

test('살 수 있나: 끔 · 3일 쉼 · 하루 12번 · 직접 주문 · AI 예산 30% 남음', () => {
  mem.clear();
  const c = { ...S.DEFAULT_SETTINGS, mode: 'dry' };
  assert.equal(S.DEFAULT_SETTINGS.meetTwo, 'live');
  assert.equal(MTm.mtWhy(c, T0), '');
  assert.equal(MTm.mtWhy({ ...c, meetTwo: 'off' }, T0), '⚙ 끔');
  assert.equal(MTm.mtWhy({ ...c, mode: 'hand' }, T0), '직접 주문');
  for (let i = 0; i < MT.dayCap; i++) MTm.mtTake('KRW-X', T0);
  assert.equal(MTm.mtToday(T0), 12); assert.match(MTm.mtWhy(c, T0), /오늘 12번 다 씀/);
  assert.equal(MTm.mtWhy(c, T0 + DAY), '', '다음 날 다시');
  assert.equal(MTm.mtBudgetOk({ aiDailyBudgetKRW: 1000 }, { aiKRW: 700 }), true);
  assert.equal(MTm.mtBudgetOk({ aiDailyBudgetKRW: 1000 }, { aiKRW: 701 }), false);
  assert.equal(MTm.mtBudgetOk({ aiDailyBudgetKRW: 0 }, { aiKRW: 9e9 }), true, '예산 0 = 한도 없음');
});

test('↩ 자동 쉼: 최근 15건(8건↑) 합 < −1.5% → 3일 쉼 (말) → 다시 실전 (그 뒤 거래만)', () => {
  mem.clear();
  const c = { ...S.DEFAULT_SETTINGS, mode: 'dry' };
  const tr = (n, pct, at0 = T0 - DAY) => Array.from({ length: n }, (_, i) => ({ mode: 'dry', pct, opened: new Date(at0 + i * 60e3).toISOString(), ai: { two: 1 } }));
  assert.deepEqual(MTm.mtStep(c, { now: T0, trades: tr(7, -1) }), [], '7건은 아직');
  assert.deepEqual(MTm.mtStep(c, { now: T0, trades: [...tr(8, -0.1), { mode: 'dry', pct: -5, opened: new Date(T0).toISOString() }] }), [], '꼬리표 없는 거래는 안 셈');
  const s = MTm.mtStep(c, { now: T0, trades: tr(8, -0.2) });
  assert.equal(s.length, 1); assert.match(s[0], /↩ 👯 한 회의에서 2개 사기: 최근 8건 합 -1\.60% < -1\.5% → 3일 쉼/);
  assert.equal(MTm.mtPhase(c, T0), 'rest'); assert.match(MTm.mtWhy(c, T0 + DAY), /3일 쉼/);
  assert.deepEqual(MTm.mtStep({ ...c, meetTwo: 'off' }, { now: T0 + 4 * DAY, trades: [] }), [], '끔이면 그대로');
  const back = MTm.mtStep(c, { now: T0 + 3 * DAY + 1, trades: tr(8, -0.2) });
  assert.match(back[0], /3일 쉼 끝 → 다시 실전/); assert.equal(MTm.mtPhase(c, T0 + 3 * DAY + 1), 'live');
  assert.equal(MTm.mtLast(MTm.mtState(), tr(8, -0.2), 'dry').n, 0, '쉼 전 거래는 안 셈');
  mem.clear();
  assert.deepEqual(MTm.mtStep(c, { now: T0, trades: tr(15, -0.1) }), [], '합 −1.5 는 안 쉼 (< 만)');
  assert.equal(MTm.mtLast({}, [...tr(5, 1), ...tr(15, -0.1, T0)], 'dry').n, 15, '최근 15건만');
});

// ── 회의 (가짜 AI · acemore 와 같은 판) ──
const mpick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2, askCov: 2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const DAIN = { decision: 'BUY', confidence: 74, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 계획' };
function fakeLLM(script, picks) {
  const calls = [];
  return {
    calls,
    async ask(q) {
      const { who } = q; calls.push(who);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75, 1.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const WEAKCF = { rk: 1, mtf: 3, d: [1, 1, 1], r: 2, s: 1, rp: 3, rn: 1, ru: [[990, 2], [1030, 1]] };
const APP = { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: '돌파 1.1% (근거 T1)', premortem: '980 깨지면', risk_codes: [], risk_evidence: '', summary: '승인' };
const mctx = (picks, c = {}, day = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...c },
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0, ...day }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const run = async (c = {}, o = {}) => {
  mem.clear(); AMm._amReset(); R.rsMemoReset(); MTm._mtEng(null);
  if (o.map !== undefined) setMap(o.map);
  if (o.polls) MTm._mtEng({ polls: o.polls });
  const P = [mpick('KRW-AAA', '에이', 1000, { cf: WEAKCF }), mpick('KRW-BBB', '비', 50, { cf: WEAKCF })];
  const llm = fakeLLM({ INSP: [{ ...DAIN }, { ...DAIN }], AGGR: [HV('approve'), HV('approve')], CONS: [HV('approve'), HV('approve')], NEUT: [HV('approve'), HV('approve')], ACE: [{ ...APP }, { ...APP }] }, P);
  const said = [], w = { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] };
  const r = await A.runResearch(llm, { ...mctx(P, c, o.day), extraOk: () => true, extraWhy: () => o.xwhy || '', strongOn: false }, w);
  return { r, said, n: llm.calls.filter(x => x === 'ACE').length };
};

test('회의: 1번째 통과 → 다른 테마 다음 순위 같은 심사 → 통과면 ×0.5 추가 (ai.two · 말 한 줄) · 같은 테마면 심사도 안 함 · 끔이면 예전 그대로', async () => {
  const on = await run({ aceMore: 'off' }, { map: MAP });
  assert.equal(on.r.decision, 'BUY'); assert.equal(on.r.market, 'KRW-AAA'); assert.equal(on.n, 2, '2번째 승우 결재 한 번 더');
  assert.equal(on.r.extras.length, 1);
  const x = on.r.extras[0];
  assert.deepEqual([x.market, x.two, x.sizeX, x.extra, x.ai.two, x.wait], ['KRW-BBB', 1, 0.5, true, 1, null]);
  assert.ok(on.said.some(([, t]) => t === '👯 같은 회의 2번째 매수 비 ×0.5 (1번째 에이 · 다른 테마)'), JSON.stringify(on.said.filter(([, t]) => /👯/.test(t))));
  assert.match(on.r.notes['KRW-BBB'], /^👯 2번째 매수 ×0\.5 · /);
  // 같은 테마: 심사 안 함 · ➕ 2등도 안 삼 (aceMore 실전이어도)
  const same = await run({}, { map: { t: { a: { s: ['AAA', 'BBB'] } }, f: {} } });
  assert.equal(same.n, 1, '같은 테마는 AI 안 부름'); assert.equal(same.r.extras.length, 0);
  assert.match(same.r.notes['KRW-BBB'], /👯 2번째 후보지만 같은 테마/);
  // 테마 모름: 30분 상관 높으면 안 삼 · 낮으면 삼
  const hi = await run({ aceMore: 'off' }, { map: null, polls: polls(Date.now(), 31, true) });
  assert.equal(hi.n, 1); assert.equal(hi.r.extras.length, 0); assert.match(hi.r.notes['KRW-BBB'], /상관/);
  const lo = await run({ aceMore: 'off' }, { map: null, polls: polls(Date.now(), 31, false) });
  assert.equal(lo.n, 2); assert.equal(lo.r.extras[0]?.two, 1);
  // 자료 모자람: 안 삼 · ➕ 2등은 예전 그대로 (확실할 때만 막음)
  const nd = await run({}, { map: null });
  assert.equal(nd.r.extras.length, 1); assert.equal(nd.r.extras[0].am, '6'); assert.equal(nd.r.extras[0].two, undefined);
  // 끔: 예전 그대로
  const off = await run({ meetTwo: 'off', aceMore: 'off' }, { map: MAP });
  assert.equal(off.n, 1); assert.equal(off.r.extras.length, 0); assert.ok(!off.said.some(([, t]) => /👯/.test(t)));
  // AI 예산 30% 이하 남음: 새 심사 안 함
  const bud = await run({ aceMore: 'off', aiDailyBudgetKRW: 1000 }, { map: MAP, day: { aiKRW: 750 } });
  assert.equal(bud.n, 1); assert.equal(bud.r.extras.length, 0);
  // 자리·손실 여유 없음: 심사 안 함 (이유 표시)
  const xw = await run({ aceMore: 'off' }, { map: MAP, xwhy: '동시 보유 한도(3개)' });
  assert.equal(xw.n, 1); assert.match(xw.r.notes['KRW-BBB'], /👯 2번째 후보지만 동시 보유 한도/);
});

test('회의: 하루 한도 · 쉼이면 새 심사 안 함 · 1번째가 안 통과면 아무것도 안 함', async () => {
  const pre = async (fn, c = {}) => { // run() 은 mem 을 비우니 상태를 run 안에서 넣음
    mem.clear(); AMm._amReset(); R.rsMemoReset(); MTm._mtEng(null); setMap(MAP); fn();
    const P = [mpick('KRW-AAA', '에이', 1000, { cf: WEAKCF }), mpick('KRW-BBB', '비', 50, { cf: WEAKCF })];
    const llm = fakeLLM({ INSP: [{ ...DAIN }, { ...DAIN }], AGGR: [HV('approve'), HV('approve')], CONS: [HV('approve'), HV('approve')], NEUT: [HV('approve'), HV('approve')], ACE: [{ ...APP }, { ...APP }] }, P);
    const w = { say() {}, busy() {}, note() {}, recall: () => [] };
    const r = await A.runResearch(llm, { ...mctx(P, { aceMore: 'off', ...c }), extraOk: () => true, extraWhy: () => '', strongOn: false }, w);
    return { r, n: llm.calls.filter(x => x === 'ACE').length };
  };
  const cap = await pre(() => { for (let i = 0; i < MT.dayCap; i++) MTm.mtTake('KRW-X'); });
  assert.equal(cap.n, 1); assert.equal(cap.r.extras.length, 0);
  const rest = await pre(() => mem.set('pt.meetTwoSt', JSON.stringify({ rest: { until: Date.now() + DAY, at: Date.now(), n: 8, s: -2 } })));
  assert.equal(rest.n, 1); assert.equal(rest.r.extras.length, 0);
  // 1번째 기각 → 예전처럼 다음 순위가 1번째 (2개 사기 줄 없음)
  mem.clear(); AMm._amReset(); R.rsMemoReset(); setMap(MAP);
  const P = [mpick('KRW-AAA', '에이', 1000, { cf: WEAKCF }), mpick('KRW-BBB', '비', 50, { cf: WEAKCF })];
  const REJ = { ...APP, verdict: 'reject', confidence: 30, risk_codes: ['notice'], risk_evidence: '공지 (근거 N1)' };
  const llm = fakeLLM({ INSP: [{ ...DAIN }, { ...DAIN }], AGGR: [HV('approve'), HV('approve')], CONS: [HV('approve'), HV('approve')], NEUT: [HV('approve'), HV('approve')], ACE: [{ ...REJ }, { ...APP }] }, P);
  const r = await A.runResearch(llm, { ...mctx(P, { aceMore: 'off', maxReview: 2 }), extraOk: () => true, extraWhy: () => '', strongOn: false }, { say() {}, busy() {}, note() {}, recall: () => [] });
  assert.ok((r.extras || []).every(x => !x.two), '1번째가 없으면 2번째도 없음');
});

test('mtRun (순수): 이미 통과한 다른 테마 후보 먼저 (새 심사 없음) · 같은 테마는 건너뜀 · fresh 아니면 새 심사 안 함', async () => {
  mem.clear();
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'dry' };
  const win = { market: 'KRW-AAA', name: '에이' }, ok = r => !!r.pass;
  const said = [], reviews = [];
  const base = { cfg, day: {}, win, ok, map: MAP, say: t => said.push(t), review: async c => { reviews.push(c.market); return { market: c.market, name: c.name, pass: 1 }; } };
  const C = { market: 'KRW-CCC', name: '씨', pass: 1 }, Bb = { market: 'KRW-BBB', name: '비', pass: 1, ai: { wf: 1 } };
  const x = await MTm.mtRun({ ...base, results: [win, C, Bb], fresh: true, pool: [] });
  assert.equal(x.market, 'KRW-BBB'); assert.deepEqual(x.ai, { wf: 1, two: 1 }); assert.equal(reviews.length, 0);
  const no = new Set();
  const y = await MTm.mtRun({ ...base, results: [win, C], no, fresh: false, pool: [Bb] });
  assert.equal(y, null); assert.ok(no.has('KRW-CCC')); assert.equal(reviews.length, 0, 'fresh 아님 → 새 심사 없음');
  const z = await MTm.mtRun({ ...base, results: [win], fresh: true, pool: [{ market: 'KRW-CCC', name: '씨', total: 2 }, { market: 'KRW-BBB', name: '비', total: 1.9 }] });
  assert.equal(z.market, 'KRW-BBB'); assert.deepEqual(reviews, ['KRW-BBB'], '같은 테마는 건너뛰고 다음 하나만');
  const q = await MTm.mtRun({ ...base, results: [win], fresh: true, pool: [{ market: 'KRW-BBB', name: '비' }, { market: 'KRW-DDD', name: '디' }], review: async c => { reviews.push(c.market); return { market: c.market, pass: 0 }; } });
  assert.equal(q, null); assert.equal(reviews.filter(m => m === 'KRW-DDD').length, 0, '새 심사는 하나만');
  assert.equal(await MTm.mtRun({ ...base, cfg: { ...cfg, meetTwo: 'off' }, results: [win, Bb], fresh: true, pool: [] }), null);
  assert.equal(await MTm.mtRun({ ...base, results: [win, { ...Bb, reason: 'insp' }], fresh: false, pool: [] }), null, '🔍 다인 거름은 안 삼');
});

test('엔진: 2번째는 1번째 산 뒤에만 (추가 줄) · 산 것만 하루 셈 · 한도면 안 삼 · 대기 작전으로 안 바꿈 · 10분마다 자동 쉼', async () => {
  mem.clear();
  const says = [];
  class E { constructor() { this.cfg = { ...S.DEFAULT_SETTINGS, mode: 'dry' }; this.ui = { say: (a, t) => says.push([a, t]) }; this.polls = [{ at: 1, px: {} }]; } async propose() { return 'buy'; } lateCheck(res, now, o) { return o; } v175Tick() { return 'v'; } }
  MTm.mtInstall(E); MTm.mtInstall(E);
  const e = new E();
  assert.equal(await e.propose({ market: 'KRW-BBB', name: '비', two: 1, extra: true }), 'buy'); assert.equal(MTm.mtToday(), 1);
  assert.equal(MTm.mtPolls(), e.polls, '엔진 1분 시세를 읽음 (새 요청 없음)');
  assert.equal(await e.propose({ market: 'KRW-BBB', name: '비', two: 1 }), 'conf', '대신 사는 자리로 올라오면 안 삼');
  assert.ok(says.some(([, t]) => /1번째가 안 사져서/.test(t)));
  assert.equal(await e.propose({ market: 'KRW-AAA' }), 'buy'); assert.equal(MTm.mtToday(), 1, '보통 매수는 안 셈');
  for (let i = 0; i < MT.dayCap; i++) MTm.mtTake('KRW-X');
  assert.equal(await e.propose({ market: 'KRW-BBB', name: '비', two: 1, extra: true }), 'conf');
  assert.deepEqual(e.lateCheck({ two: 1 }, 5, {}), { noWait: true }); assert.deepEqual(e.lateCheck({}, 5, { a: 1 }), { a: 1 });
  mem.set('pt.journal', JSON.stringify(Array.from({ length: 8 }, (_, i) => ({ mode: 'dry', pct: -0.3, opened: new Date(Date.now() - DAY + i * MIN).toISOString(), ai: { two: 1 } }))));
  assert.equal(e.v175Tick(), 'v'); assert.ok(says.some(([a, t]) => a === 'ZEN' && /↩ 👯/.test(t))); assert.equal(MTm.mtPhase(e.cfg), 'rest');
  MTm._mtEng(null);
});

test('3번째 매수 없음: 🚩 선발대가 다른 코인을 샀으면 2번째 안 삼 · 2개 산 회의 뒤 🔍 구조 매수 안 함 · w1 꼬리표', async () => {
  mem.clear();
  const says = [];
  class E { constructor() { this.cfg = { ...S.DEFAULT_SETTINGS, mode: 'dry' }; this.ui = { say: (a, t) => says.push([a, t]) }; this.st = { positions: [] }; this.log = () => {}; } async propose() { return 'buy'; } lateCheck() { return null; } v175Tick() {} async rescueStep() { return null; } }
  MTm.mtInstall(E);
  const e = new E();
  const row = MTm.mtRow({ market: 'KRW-BBB', name: '비', ai: { x: 1 } }, { market: 'KRW-AAA', name: '에이' });
  assert.equal(row.w1, 'KRW-AAA'); assert.equal(row.sizeX, MT.k); assert.equal(row.ai.two, 1); assert.equal(row.ai.x, 1);
  e.st.positions = [{ market: 'KRW-CCC', scout: true }];
  assert.equal(await e.propose(row), 'conf', '선발대 + 1번째 + 2번째 = 3개 → 안 삼'); assert.ok(says.some(([, t]) => /선발대/.test(t))); assert.equal(MTm.mtToday(), 0);
  e.st.positions = [{ market: 'KRW-AAA', scout: true }];
  assert.equal(await e.propose(row), 'buy', '선발대가 1번째 코인이면 2개'); assert.equal(MTm.mtToday(), 1);
  e.rsNow = { rows: [1] };
  assert.equal(await e.propose({ market: 'KRW-DDD', name: '디' }), 'buy'); assert.deepEqual(e.rsNow, { rows: [1] }, '보통 매수는 구조 매수 줄 그대로');
  assert.equal(await e.propose({ ...row, market: 'KRW-DDD' }), 'buy'); assert.equal(e.rsNow, null, '2개 산 회의 뒤 구조 매수 줄을 비움 (3번째 없음)');
  assert.equal(E.prototype.rescueStep.name, 'rescueStep', '구조 매수는 안 감쌈');
  MTm._mtEng(null);
});

test('카드 줄 · 서버 → 폰 (숫자 4개 · 작게) · 📋 증명판 줄', () => {
  mem.clear();
  const c = { ...S.DEFAULT_SETTINGS, mode: 'dry' };
  MTm.mtTake('KRW-B'); MTm.mtTake('KRW-C');
  const tr = Array.from({ length: 3 }, (_, i) => ({ mode: 'dry', pct: [0.5, -0.2, 0.4][i], opened: new Date(Date.now() - DAY + i * MIN).toISOString(), ai: { two: 1 } }));
  const s = MTm.mtSum(c, Date.now(), { trades: tr });
  assert.deepEqual(s, { p: 2, n: 2, c: 3, s: 0.7 }); assert.ok(JSON.stringify(s).length < 60);
  const v = MTm.mtIn(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(v, s); assert.equal(MTm.mtIn(null), null); assert.deepEqual(MTm.mtIn({ p: 9, n: -1, c: 99, s: 'x' }), { p: 0, n: 0, c: 15, s: null });
  assert.equal(MTm.mtLine(v), '👯 2개 사기: 오늘 2 · 최근 15건 합 +0.70% (3건)');
  assert.equal(MTm.mtLine({ p: 1, n: 0, c: 0, s: null }), '👯 2개 사기: 오늘 0 (3일 쉼) · 최근 15건 합 —');
  assert.match(MTm.mtCard(v), /<p class="note">👯 2개 사기: 오늘 2/); assert.equal(MTm.mtCard(null), '');
  const L = PB.pbLanes().find(x => x.id === 'meetTwo');
  assert.ok(L); assert.equal(L.set, 'meetTwo'); assert.equal(L.state({ cfg: c, now: Date.now() }), 'live'); assert.equal(L.state({ cfg: { ...c, meetTwo: 'off' }, now: Date.now() }), 'off');
  const pg = L.progress({ cfg: c, trades: () => tr }); assert.deepEqual([pg.n, pg.need, pg.m, pg.mNeed], [3, 8, 0.7, -1.5]);
});

test('⚙ meetTwo 네 곳 · 한 번 옮기기 · 백업 · 💾 LEVER_KEYS · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.meetTwo, 'live'); assert.equal(S.DEFAULT_SETTINGS.mtV1, 1);
  const f = U.FIELDS.meetTwo; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="meetTwo"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.meetTwo\.value = c\.meetTwo === 'off' \? 'off' : 'live'/); assert.match(m, /c\.meetTwo = f\.elements\.meetTwo\.value === 'off' \? 'off' : 'live'/);
  assert.match(m, /mtCard\(mtNow\(\)\)/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.mtMigrate(store), true);
  assert.equal(JSON.parse(ls.get('pt.settings')).meetTwo, 'live'); assert.equal(S.mtMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ meetTwo: 'off' })); S.mtMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).meetTwo, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.mtFixS({ meetTwo: 'x' }), { meetTwo: 'live', mtV1: 1 });
  assert.match(read('app/js/backup.js'), /if \(!\(o\.mtV1 >= 1\)\) mtFixS\(o\);/);
  assert.ok(B.LEVER_KEYS.includes('meetTwoSt'));
  assert.match(read('app/sw.js'), /'js\/meettwo\.js'/);
  const Rd = read('app/README.md'); assert.ok(Rd.includes('\n## v228.166 👯 한 회의에서 2개 사기')); // 📈 v228.167 주식팀 자리가 맨 위로 올라감
  assert.ok(!/claude-|opus|sonnet|haiku/i.test(read('app/js/meettwo.js')), '모델 이름 없음');
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/meettwo|meetTwo/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/meettwo\.js'\)\.then\(m => m\.mtInstall\(Engine\)\)/);
  assert.match(read('app/js/srvhost.js'), /mt: \(\(\) => \{ try \{ return mtSum\(/);
  assert.match(read('app/js/viewer.js'), /st\.mt = mtIn\(M\.mt\)/);
  const Ag = read('app/js/agents.js');
  assert.match(Ag, /^import \{ mtMode, mtRun \} from '\.\/meettwo\.js';/m, '주석이 import 를 삼키지 않음');
  assert.ok(Ag.indexOf('await mtRun(') < Ag.indexOf('👔 v228.111 ➕ 6번'), '➕ 2등 앞');
});
