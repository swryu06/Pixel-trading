// 🧑‍⚖️ v191 도현 빼기 (다인이 거름): 토론 → 🔍 다인 → 리스크 팀 → 승우 · 하루 40번 · 다인 성적표 · ⏱ 성안 타이밍 그림자
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const Z = await import('../../app/js/zenoff.js');
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/debatestats.js');
const O = await import('../../app/js/opendebate.js');
const { runResearch, verdictLine, inspStop, passes } = A;
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75, 1.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }, { metric: 'buy', op: '>=', thr: 60, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else j = script[who].shift();
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ZEN = v => ({ verdict: v, conviction: 70, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['sell_pressure'] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, summary: '산다' };
// 다인 흉내 (증명 전 = live false): 코인마다 { act, P, C }
const inspFake = spec => (b) => { const s = spec[b.market]; if (!s) return null; const ip = { v: s.act, P: s.P ?? 0.2, C: s.C ?? 0.1, pv: 1 }; return { ip, r: { by: [] }, live: !!s.live, act: s.act, audit: !!s.audit, line: `🔍 ${b.name} → ${s.act}`, aceLine: '', note: { summary: 'x', sections: [] } }; };
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const ctx = (insp, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...(insp ? { insp } : {}), ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('⚙ 기본 켬 · 엔진만 켬 (ctx.zenOff) · 설정·화면·버전', () => {
  assert.equal(S.DEFAULT_SETTINGS.zenOff, true);
  assert.equal(Z.zoOn({ zenOff: true, cfg: {} }), true);
  assert.equal(Z.zoOn({ zenOff: true, cfg: { zenOff: false } }), true, '📝 v229 ⚙ 칸 없앰 · 예전에 끈 설정도 무시 (엔진이 늘 켬)');
  assert.equal(Z.zoOn({ cfg: { zenOff: true } }), false, '엔진 표시 없는 옛 길은 예전 그대로');
  assert.doesNotMatch(read('app/js/engine.js'), /zenOff: this\.cfg\.zenOff/); assert.match(read('app/js/engine.js'), /zenOff: true, \/\/ 📝 v229 늘 도현 빼기/);
  assert.doesNotMatch(read('app/index.html'), /name="zenOff"/); assert.match(read('app/index.html'), /id="zocard"/);
  assert.doesNotMatch(read('app/js/settingsui.js'), /zenOff: \[/);
  localStorage.setItem('pt.settings', JSON.stringify({ zenOff: false })); S.zenOffAlways(); assert.equal(JSON.parse(localStorage.getItem('pt.settings')).zenOff, true, '📝 v229 저장된 끔 → 켬');
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.287';$/m); assert.ok(sw.includes("'js/zenoff.js'"));
  assert.match(read('app/README.md'), /## 🧑‍⚖️ v191 도현 빼기/);
});

test('🧑‍⚖️ 도현 빼기: 도현(ZEN) 안 부름 · 토론 → 다인 통과 → 승우 (토론 글 + 참고 줄 · user 쪽) · 매수', async () => {
  mem.clear();
  const llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'B' } }), { openDebate: true, odMemo: {}, debAcc: () => '🗣 최근 숫자 토론 적중: 강혁 60% (10)', yrLine: () => '📈 1년 비슷한 장면 n 30' }), o);
  assert.ok(!llm.calls.includes('ZEN'), llm.calls.join(','));
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-AAA'); assert.ok(passes(r, ctx()));
  assert.equal(r.zen.zo, 1); assert.equal(r.zo.ia, 'B'); assert.equal(r.zo.b, 1);
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.match(ace.user, /토론:\n/); assert.match(ace.user, /📝 다인 계획/); assert.match(ace.user, /🔍 감사관 다인: 통과/);
  assert.ok(!llm.calls.includes('INSP'), '📝 v228.20 다인 계획은 코드 (AI 0원 · ⚙ dainAi 켜야 AI)'); assert.ok(!/도현/.test(ace.user.split('토론:')[1] || ''), '승우 user 뒤쪽에 도현 없음');
  assert.match(ace.user, /🗣 최근 숫자 토론 적중/); assert.match(ace.user, /📈 1년 비슷한 장면/);
  assert.ok(!/도현 빼기/.test(ace.system), '캐시되는 system 은 그대로');
  assert.match(ace.user, /다인 계획: \{/); assert.ok(!/ZEN 판정:/.test(ace.user));
  assert.ok(Array.isArray(r.dc) && r.dc.length >= 2, '🗣 숫자 주장 검산은 그대로 (코드)');
  assert.ok(o.said.some(([a, t]) => a === 'INSP' && /회의 순서: 토론 → 다인 계획/.test(t)));
  assert.equal(Z.capRead().n, 1, '승우 한 번 셈');
});

test('엔진 표시(ctx.zenOff) 없는 옛 길 = 예전 그대로: 도현 부름 · zo 없음 · 한도 안 셈 (📝 v229 엔진은 늘 표시 · ⚙ 끔은 무시)', async () => {
  for (const c of [ctx(inspFake({ 'KRW-AAA': { act: 'B' } }), { zenOff: undefined })]) {
    mem.clear();
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
    const r = await runResearch(llm, c, io());
    assert.equal(llm.calls.filter(x => x === 'ZEN').length, 1);
    assert.equal(r.zo, undefined); assert.ok(!r.zen.zo); assert.equal(r.decision, 'BUY');
    assert.ok(!/도현 빼기/.test(llm.reqs.find(q => q.who === 'ACE').user));
    assert.equal(Z.capRead().n, 0);
  }
});

test('🔍 다인 거부권 (증명 없이): 안 사기·🪝 대기 → 토론 전에 멈춤 (토론·승우·성안·리스크 팀 안 부름 · AI 0원) · insp · 다음 순위 안 봄', async () => {
  for (const act of ['N', 'W']) {
    mem.clear();
    const llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
    const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act, C: 1, P: 0 }, 'KRW-BBB': { act: 'B' } })), io());
    assert.equal(r.reason, 'insp'); assert.equal(r.decision, 'HOLD'); assert.equal(r.market, 'KRW-AAA'); assert.equal(r.ipre, 1);
    assert.ok(!['ACE', 'BLITZ', 'ZEN', 'BULL', 'BEAR'].some(w => llm.calls.includes(w)), llm.calls.join(','));
    assert.ok(inspStop(r, ctx()));
    assert.equal(r.zo.ia, act); assert.ok(!r.cf);
    assert.match(verdictLine(r, ctx()), act === 'W' ? /🔍 다인 🪝 대기.*토론 전에 거름/ : /🔍 다인 안 사기.*토론 전에 거름/);
    assert.equal(r.others.length, 0);
    assert.equal(r.wait, null);
    assert.equal(Z.capRead().n, 0, '승우 안 불러 한도 안 씀');
  }
});

test('🎲 증명 전 다인도 표본 감사 (4개 중 1개): 회의를 끝까지 · 승우 판단만 기록 (안 삼 · 한도에 셈) → 다인 증명 자료 (au · a)', async () => {
  mem.clear();
  const llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'N', C: 1, P: 0, audit: true }, 'KRW-BBB': { act: 'B' } })), io());
  assert.ok(llm.calls.includes('BULL') && llm.calls.includes('ACE') && !llm.calls.includes('ZEN'), llm.calls.join(','));
  assert.equal(r.reason, 'insp'); assert.equal(r.decision, 'HOLD'); assert.equal(r.cf, 1); assert.equal(r.ace.decision, 'BUY');
  assert.ok(!r.zo.b, '안 삼'); assert.ok(Array.isArray(r.dc) && r.dc.length, '🗣 dc 는 그대로');
  assert.equal(Z.capRead().n, 1);
  assert.ok(!passes(r, ctx()));
  // 기록: 회의실 판단을 앎 (au · 승우 매수 → a)
  const I = await import('../../app/js/inspect.js');
  const ip = { v: 'N', P: 0, C: 1, pv: 1 };
  const self = { cfg: { inspectPanel: 'auto' }, inspM: { snap: 's', of: () => ({ ip: { ...ip }, r: {} }) } };
  const f = I.methods.inspPrep.call(self, r, 's');
  const o = f({ market: 'KRW-AAA' }); assert.equal(o.ip.au, 1); assert.equal(o.ip.a, 1); assert.ok(!o.ip.x);
  // inspPre: 도현 빼기면 증명 전이라도 '사기'가 아니면 표본을 뽑음 (같은 FNV)
  assert.match(read('app/js/inspect.js'), /zoM \? act === 'N' \|\| \(act === 'W' && !live\) : live && act === 'N'/); // 🔧 v226.19 증명된 🪝 대기는 표본 아님
});

test('🔍 다인 못 봄 (⚙ 끔 · 규칙 전) · ⚙ 다인 그림자 → 🔧 v192: 도현 안 부름 · 다인 단계만 건너뛰고 토론 → 승우 (한도에 셈)', async () => {
  mem.clear();
  let llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
  let r = await runResearch(llm, ctx(null), io());
  assert.ok(!llm.calls.includes('ZEN') && llm.calls.includes('ACE'), llm.calls.join(',')); assert.equal(r.zo.ia, null);
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /다인 계획/);
  assert.equal(Z.capRead().n, 1);
  // ⚙ 다인 그림자: 다인이 '안 사기'라도 막지 않음 (그림자) · 도현도 안 부름
  mem.clear();
  llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
  r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'N', C: 1 } }), {}, { inspectPanel: 'shadow' }), io());
  assert.ok(!llm.calls.includes('ZEN') && llm.calls.includes('ACE'), llm.calls.join(',')); assert.equal(r.zo.ia, null); assert.equal(r.decision, 'BUY');
});

test('📝 v229 코드 성안 끔이어도 성안 AI 계획은 안 부름 · 다인 계획(실패면 성안 코드 계획)이 실제 계획', async () => {
  mem.clear();
  const llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'B' } })), io());
  assert.ok(!llm.calls.includes('BLITZ'), llm.calls.join(',')); assert.ok(!llm.calls.includes('INSP'), '📝 v228.20 다인 계획은 코드'); assert.equal(r.plan.dsrc, 'code');
  assert.equal(r.decision, 'BUY'); assert.ok(r.plan.stop_price > 0 && r.plan.stop_price < 1000 && r.plan.target_price > 1000, JSON.stringify(r.plan));
});

test('⏳ 승우 한도: 답을 받은 결재만 · 대기 작전 결재·눌림 재확인도 셈 · zocap 은 표에 이름 · 다인 기록 x', async () => {
  mem.clear();
  { const r0 = await runResearch({ calls: [], reqs: [], async ask(q) { if (q.who === 'ACE') throw new Error('통신'); return fakeLLM({ BLITZ: [PLAN] }, PICKS).ask(q); } }, ctx(inspFake({ 'KRW-AAA': { act: 'B' } }), { snap: { picks: [PICKS[0]], market: {} } }, { maxReview: 1 }), io()); assert.equal(r0.reason, 'error', '🩹 v226.15 승우 통신 오류는 관망으로 (회의는 안 멈춤)'); }
  assert.equal(Z.capRead().n, 0, '실패한 결재는 안 셈');
  const R = { decision: 'BUY', confidence: 80, stop_price: 990, target_price: 1020, size_multiplier: 1, premortem: '', summary: 'ok' };
  const w = { setAt: Date.now() - 60e3, ref: 1000, entry: 990, zen: { thesis: 't' }, bull: 'b', bear: 'r', market: 'KRW-AAA', name: '에이' };
  await A.recheckWait({ async ask() { return { json: { ...R } }; } }, { cfg: { ...S.DEFAULT_SETTINGS }, weights: {}, agentLessons: () => [] }, w, PICKS[0]);
  assert.equal(Z.capRead(Date.now(), undefined, 'w').n, 1, '눌림 재확인 승우도 셈 (🔓 v228.x 작전 결재는 따로 zoCapW)'); assert.equal(Z.capRead().n, 0, '회의 결재 한도는 안 깎음');
  await A.recheckWait({ async ask() { return { json: { ...R } }; } }, { cfg: { ...S.DEFAULT_SETTINGS, zenOff: false }, weights: {}, agentLessons: () => [] }, w, PICKS[0]);
  assert.equal(Z.capRead(Date.now(), undefined, 'w').n, 2, '📝 v229 ⚙ 칸이 없어져 늘 셈');
  assert.match(read('app/js/agents.js'), /if \(!skip\) \{ try \{ capTake\(Date\.now\(\), 'w'\);/);
  const J = await import('../../app/js/journal.js');
  assert.equal(J.OUTCOME_LABEL.zocap[0], '🧑‍⚖️ 승우 한도');
  const I = await import('../../app/js/inspect.js');
  const self = { cfg: { inspectPanel: 'auto' }, inspM: { snap: 's', of: () => ({ ip: { v: 'B', P: 0.2, C: 0, pv: 1 }, r: {} }) } };
  const o = I.methods.inspPrep.call(self, { market: 'KRW-AAA', reason: 'zocap', decision: 'HOLD' }, 's')({ market: 'KRW-AAA' });
  assert.equal(o.ip.x, 1, '회의실 판단 모름'); assert.ok(!o.ip.au);
});

test('확실 = 사기 · 사기 쪽 ≥ 1 · 안 사기 쪽 ≤ 0.25', () => {
  assert.equal(Z.zoSure({ v: 'B', P: 1, C: 0.25 }), true);
  assert.equal(Z.zoSure({ v: 'B', P: 0.99, C: 0 }), false);
  assert.equal(Z.zoSure({ v: 'B', P: 2, C: 0.3 }), false);
  assert.equal(Z.zoSure({ v: 'W', P: 2, C: 0 }), false);
  assert.equal(Z.zoSure(null), false);
});

test('⏳ 승우 하루 40번: 넘으면 확실 후보만 (아니면 토론도 안 함 · zocap) · 날짜 바뀌면 0', async () => {
  mem.clear();
  const now = Date.now(), d = Z.kstDay(now);
  for (let i = 0; i < 3; i++) Z.capTake(now);
  assert.deepEqual(Z.capRead(now), { d, n: 3, max: 160 } /* 🔧 v226.33 기본 40 → 80 · 🔓 v228.x 160 */);
  assert.equal(Z.capRead(now + 86400e3).n, 0, '다음 날 0');
  S.save('zoCap', { d, n: 200 });
  assert.equal(Z.capOk(Z.capRead(now), false), false); assert.equal(Z.capOk(Z.capRead(now), true), true);
  // 확실 아님 → 안 봄
  let llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  let r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'B' }, 'KRW-BBB': { act: 'B' } })), o);
  assert.ok(!llm.calls.includes('ACE') && !llm.calls.includes('BULL'), llm.calls.join(','));
  assert.equal(r.reason, 'zocap'); assert.equal(r.zo.cap, 1); assert.equal(r.others.length, 1, '다음 후보도 한도로 안 봄 (싼 확인)');
  assert.match(verdictLine(r, ctx()), /승우 한도 · 다인 확실 아님/);
  assert.ok(o.said.some(([, t]) => /승우 한도 · 다인 확실 아님/.test(t)));
  assert.equal(Z.capRead(now).n, 200);
  // 확실 → 승우에게 (한도 넘어도)
  llm = fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
  r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'B', P: 1.4, C: 0 } })), io());
  assert.ok(llm.calls.includes('ACE')); assert.equal(r.decision, 'BUY'); assert.equal(r.zo.s, 1);
  assert.equal(Z.capRead(now).n, 201);
  // 한도는 엔진 다시 켜도 그대로 (저장소)
  assert.match(read('app/js/zenoff.js'), /save\('zoCap'/);
});

test('⏱ 성안 타이밍 그림자: 📝 v229 성안이 다인에 합쳐져 회의에선 안 부름 (예전 기록·채점은 그대로) · 예산 다 쓰면 안 부름', async () => {
  mem.clear();
  const SH = { mode: 'pullback', pct: 0.4, wait_min: 12, why: '눌림' };
  const llm = fakeLLM({ BLITZ: [PLAN, SH], ACE: [{ ...BUY }] }, PICKS);
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { act: 'B' } }), {}, { style: 'scalp' }), io());
  await A.zoTimingWait();
  assert.equal(r.decision, 'BUY'); assert.ok(r.plan.stop_price < 1000 && r.plan.target_price > 1000);
  assert.equal(llm.reqs.filter(q => q.who === 'BLITZ').length, 0, '성안 AI 안 부름');
  assert.equal(Z.timingLog().length, 0, '그림자 기록 없음');
  // 예산 다 씀 → 안 부름
  const l2 = { calls: 0, async ask() { this.calls++; return { json: SH }; } };
  assert.equal(await A.zoTiming(l2, { cfg: { aiDailyBudgetKRW: 100 }, day: { aiKRW: 100 } }, PICKS[0], PLAN), null); assert.equal(l2.calls, 0);
  // 관망이면 안 부름
  mem.clear();
  const l3 = fakeLLM({ BLITZ: [PLAN, SH], ACE: [{ decision: 'HOLD', confidence: 40, summary: '관망', risk_codes: ['sell_pressure'] }] }, [PICKS[0]]);
  await runResearch(l3, ctx(inspFake({ 'KRW-AAA': { act: 'B' } }), { snap: { picks: [PICKS[0]], market: {} } }, { style: 'scalp', maxReview: 1 }), io());
  await A.zoTimingWait();
  assert.equal(l3.reqs.filter(q => q.who === 'BLITZ').length, 0); assert.equal(Z.timingLog().length, 0);
});

test('⏱ 성안 그림자 채점: 지금 · 눌림 (오면 그 값 · 안 오면 0) · 돌파', () => {
  const t0 = Date.parse('2026-12-22T01:00:00Z');
  const bar = (i, o, h, l, c) => ({ t: new Date(t0 + i * 60e3 + 9 * 3600e3).toISOString().slice(0, 19), open: o, high: h, low: l, close: c });
  const bars = Array.from({ length: 70 }, (_, i) => i < 5 ? bar(i, 1000, 1001, 990, 995) : bar(i, 995 + i, 996 + i, 994 + i, 995 + i));
  const e = { at: t0, px: 1000, sp: 1, tp: 2, mode: 'now', pct: 0, wait: 0 };
  const now = Z.scoreTiming(e, bars, 0.2); assert.equal(now.f, 1); assert.equal(now.d, 0);
  const pb = Z.scoreTiming({ ...e, mode: 'pullback', pct: 0.8, wait: 10 }, bars, 0.2); assert.equal(pb.f, 1); assert.ok(pb.s > now.s, '더 싸게 들어가 더 남음');
  const miss = Z.scoreTiming({ ...e, mode: 'pullback', pct: 1.5, wait: 10 }, bars, 0.2); assert.equal(miss.f, 0); assert.equal(miss.s, 0);
  const bo = Z.scoreTiming({ ...e, mode: 'breakout', pct: 0.5, wait: 30 }, bars, 0.2); assert.equal(bo.f, 1);
  // 1분봉이 최대 보유(60분) 끝까지 안 왔으면 채점 안 함 (35분에 잘린 '시간 끝' 값을 최종으로 안 씀)
  const flat = n => Array.from({ length: n }, (_, i) => (i < 40 ? bar(i, 1000, 1001, 999, 1000) : bar(i, 1000 + (i - 40) * 2, 1001 + (i - 40) * 2, 999 + (i - 40) * 2, 1000 + (i - 40) * 2)));
  assert.equal(Z.scoreTiming(e, flat(36), 0.2), null);
  const full = Z.scoreTiming(e, flat(100), 0.2); assert.ok(full && full.a > 1, JSON.stringify(full));
  const dip = n => Array.from({ length: n }, (_, i) => bar(i, 1000, 1001, i === 20 ? 990 : 999, 1000));
  assert.equal(Z.scoreTiming({ ...e, mode: 'pullback', pct: 0.8, wait: 30 }, dip(65), 0.2), null, '늦게 들어간 계획도 그 뒤 60분이 다 와야');
  assert.equal(Z.scoreTiming({ ...e, mode: 'pullback', pct: 0.8, wait: 30 }, dip(90), 0.2)?.f, 1);
  assert.ok(Z.ZO.scoreMin >= Z.ZO.waitMax + 60, '채점은 대기 + 최대 보유 뒤');
  assert.deepEqual(Z.timingPlanOf({ mode: 'pullback', pct: 9, wait_min: 99 }), { mode: 'pullback', pct: 2, wait: 30 });
  assert.deepEqual(Z.timingPlanOf({ mode: 'x' }), { mode: 'now', pct: 0, wait: 0 });
  const st = Z.timingStats([{ at: t0, mode: 'pullback', sc: { a: 1, s: 1.5, f: 1, d: 0.5 } }, { at: t0, mode: 'now', sc: { a: 1, s: 1, f: 1, d: 0 } }, { at: t0, mode: 'now' }]);
  assert.equal(st.n, 2); assert.equal(st.d, 0.25); assert.equal(st.fill, 100); assert.equal(st.pend, 1);
});

// ── 성적표 (순수) ───────────────────────────────────────────────────────────
const at = (d, h) => new Date(Date.parse(`2026-12-${String(d).padStart(2, '0')}T0${h}:00:00Z`)).toISOString();
function pastFixture(sign = 1) {
  const L = [];
  for (let d = 10; d < 18; d++) {
    // 도현 막음·다인 통과 → +1.0 · 도현 통과·다인 막음 → −0.5 (sign 으로 뒤집음) · 둘 다 통과 +0.3 · 둘 다 막음 −0.2
    const rows = [['KRW-AAA', 'HOLD', 'B', sign * (1 + (d % 3) * 0.1)], ['KRW-BBB', 'BUY', 'N', sign * (-0.5 - (d % 2) * 0.1)], ['KRW-CCC', 'BUY', 'B', 0.3], ['KRW-DDD', 'AVOID', 'W', -0.2]];
    for (const [m, v, iv, xr] of rows) { const a = at(d, 1); L.push({ at: a, market: m, src: 'ZEN', verdict: v }, { at: a, market: m, src: 'TEAM', ip: { v: iv, P: 0.5, C: 0.1, pv: 1 }, xr }); }
  }
  return L;
}
test('🧑‍⚖️ 성적표 (a) 예전 짝: 칸 · 거르는 실력 · 바꾸면 얼마 · 판정은 확실할 때만', () => {
  const s = Z.zoStats(pastFixture(1));
  assert.equal(s.past.n, 32);
  assert.equal(s.past.cells.zBdP.n, 8); assert.equal(s.past.cells.zPdB.n, 8); assert.equal(s.past.cells.zPdP.n, 8); assert.equal(s.past.cells.zBdB.n, 8);
  assert.equal(s.past.cells.zBdP.win, 100); assert.equal(s.past.cells.zPdB.win, 0);
  assert.equal(s.past.zen.pass.n, 16); assert.equal(s.past.dain.pass.n, 16);
  assert.ok(s.past.sw.m > 0.7 && s.past.sw.m < 0.9 && s.past.sw.days === 8 && s.past.sw.t > 5, JSON.stringify(s.past.sw)); // 날짜마다 갈린 후보 평균 (합 아님)
  assert.equal(s.verdict, 'dain');
  assert.ok(s.past.dain.m > s.past.zen.m);
  const s2 = Z.zoStats(pastFixture(-1)); assert.equal(s2.verdict, 'zen');
  // 날짜가 적으면 자료 부족
  const few = pastFixture(1).filter(p => p.at < at(13, 0)); assert.equal(Z.zoStats(few).verdict, 'few');
  // 같은 코인 60분 안 재회의는 첫 번만 · 채점 전은 대기
  const dup = [...pastFixture(1), { at: at(17, 1).replace('01:00', '01:30'), market: 'KRW-AAA', src: 'ZEN', verdict: 'BUY' }, { at: at(17, 1).replace('01:00', '01:30'), market: 'KRW-AAA', src: 'TEAM', ip: { v: 'B' }, xr: 2 }, { at: at(17, 5), market: 'KRW-EEE', src: 'ZEN', verdict: 'BUY' }, { at: at(17, 5), market: 'KRW-EEE', src: 'TEAM', ip: { v: 'B' }, xr: null }];
  const sd = Z.zoStats(dup); assert.equal(sd.past.n, 32); assert.equal(sd.past.pend, 1);
  // 실전 다인이 토론 전에 거른 날(ip.pre · 🎲 cf)은 뺌 (그날은 막은 후보 4개 중 1개만 도현까지 가서 치우침)
  const cutL = [...pastFixture(1), { at: at(12, 3), market: 'KRW-ZZZ', src: 'TEAM', ip: { v: 'N', pre: 1, x: 1 }, xr: -1 }];
  const sc = Z.zoStats(cutL); assert.equal(sc.past.n, 28); assert.equal(sc.past.cut, 4); assert.equal(sc.past.cutDays, 1); assert.equal(sc.past.sw.days, 7);
  assert.match(Z.zoCard(cutL, {}, [], Date.parse(at(18, 1))), /실전 다인이 토론 전에 거른 날 1일의 4개/);
});
test('🧑‍⚖️ 성적표 (b) 도현 빼기 뒤: 다인 통과·막음·확실·못 봄·한도·매수', () => {
  const L = [];
  for (let d = 10; d < 14; d++) {
    const a = at(d, 2);
    for (const [m, ia, s, cap, b, xr] of [['KRW-AAA', 'B', 1, 0, 1, 0.8], ['KRW-BBB', 'N', 0, 0, 0, -0.6], ['KRW-CCC', null, 0, 0, 0, 0.1], ['KRW-DDD', 'B', 0, 1, 0, 0.2]]) {
      L.push({ at: a, market: m, src: 'DEB', zo: 1, ia, ...(s ? { s: 1 } : {}), ...(cap ? { cap: 1 } : {}), ...(b ? { b: 1 } : {}) }, { at: a, market: m, src: 'TEAM', xr });
    }
  }
  const s = Z.zoStats(L).now;
  assert.equal(s.all, 16); assert.equal(s.n, 16);
  assert.equal(s.pass.n, 8); assert.equal(s.block.n, 4); assert.equal(s.sure.n, 4); assert.equal(s.nosee.n, 4); assert.equal(s.cap.n, 4); assert.equal(s.buy.n, 4);
  assert.equal(s.sure.mean, 0.8); assert.equal(s.block.mean, -0.6);
  const html = Z.zoCard(L, { zenOff: true }, []);
  assert.match(html, /🧑‍⚖️ 판정 단계 빼기 켬/); assert.match(html, /오늘 승우 \d+\/160/ /* 🔓 v228.x 기본 160 */); assert.match(html, /<details>/); assert.match(html, /아직 자료 부족/);
  assert.ok(!/undefined|NaN/.test(html));
  assert.match(Z.zoCard([], { zenOff: false }, []), /꺼짐/);
});

test('🗣 숫자 토론 성적·적중률은 DEB 줄(도현 빼기 뒤)의 dc 도 읽음 · 도현 성적(ZEN 줄)엔 안 섞임', () => {
  const a = at(15, 3);
  const L = [{ at: a, market: 'KRW-AAA', src: 'DEB', zo: 1, ia: 'B', dc: [{ w: 'B', k: 'r15', ok: 1 }, { w: 'R', k: 'buy', ok: 0 }] }, { at: a, market: 'KRW-AAA', src: 'TEAM', xr: 0.5 }];
  const s = D.debateStats(L); assert.equal(s.all, 1); assert.equal(s.n, 1); assert.equal(s.by.B.ok, 1); assert.equal(s.by.R.wrong, 1);
  const acc = O.debateAcc(L); assert.equal(acc.B.n, 1); assert.equal(acc.R.n, 1);
  const en = read('app/js/engine.js');
  assert.match(en, /if \(r\.zo\) J\.recordPrediction\(\{[^\n]*src: 'DEB'/); assert.match(en, /r\.zen && !r\.zen\.skipped && !r\.zen\.zo\) J\.recordPrediction/);
});

test('📣 예전 기록이 도현이 확실히 낫다는 알림은 📝 v229 부터 안 띄움 (도현 길 없음 · 설정 그대로)', () => {
  mem.clear();
  const said = [], e = { cfg: { zenOff: true }, ui: { say: (a, t) => said.push(t) } };
  const J = { preds: () => pastFixture(-1) };
  // preds 는 journal 에서 읽음 → 저장소에 넣음
  S.save('preds', J.preds());
  const t = Z.methods.zoNotice.call(e, Date.parse('2026-12-22T03:00:00Z'));
  assert.equal(t, null, '📝 v229 도현 길이 없어져 \'도현을 다시 켜라\' 알림은 안 띄움'); assert.equal(said.length, 0); assert.equal(Z.ZO_NOTICE_OFF, true);
  assert.equal(e.cfg.zenOff, true, '설정은 그대로');
});

test('📋 직무표 · 사무실: 도현·다인·승우·성안 글 · 도현 빼기면 도현은 토론 자리로 안 감', async () => {
  const { JOBS } = await import('../../app/js/jobs.js');
  assert.match(JOBS.ZEN.job, /판정 단계 빼기/); assert.match(JOBS.INSP.job, /판정 단계 빼기면 토론 뒤 증명 없이 거름/); assert.match(JOBS.ACE.job, /하루 한도\(기본 80/); assert.match(JOBS.BLITZ.job, /타이밍 그림자/);
  mem.clear();
  const g = []; const o = { ...io(), gather: (a, b) => g.push(b) };
  await runResearch(fakeLLM({ BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), ctx(inspFake({ 'KRW-AAA': { act: 'B' } })), o);
  assert.ok(g.length && g.every(b => !b.includes('ZEN')));
});
