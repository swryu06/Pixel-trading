// ⏱ v228.85 검토 고침: 토론 빈자리 → 승우에게 알림·⭐ 끔 · 민호 코드 판정도 안전 반대 · 기찬·영민 잠깐 몰림 한 번 더 · 느릴 때 p90 · 401·403 은 위로 · 서진 잘림은 다시 안 물음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const D = await import('../../app/js/dainplan.js');
const F = await import('../../app/js/stf.js');
const L = await import('../../app/js/hklat.js');
const C = await import('../../app/js/codecrew.js');
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

// ── 회의 (가짜 AI) · riskroles 와 같은 판 ──
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0 });
const DAIN = { decision: 'BUY', confidence: 74, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 계획' };
const TO = () => { throw Object.assign(new Error('시간 초과 (40초)'), { timeout: true }); };
function fakeLLM(script, picks, opt = {}) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      if (opt[who]) return opt[who](q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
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
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...cfg },
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const ACEV = (verdict, o = {}) => ({ verdict, confidence: 80, size: 0, stop: 0, target: 0, reason: `돌파 거래대금 2.2배 (근거 D2) ${verdict}`, premortem: '980 깨지면', risk_codes: [], risk_evidence: '', summary: `근거 D2 · ${verdict}`, ...o });
const SC = { style: 'scalp' };
const P1 = (o = {}) => [pick('KRW-AAA', '에이', 1000, o)];

test('🗣 dbtGap: 그 쪽 답을 하나도 못 받았을 때만 빈자리 · 한 줄 글', () => {
  const m = (who, miss) => ({ who, text: 'x', ...(miss ? { num: { miss } } : {}) });
  assert.deepEqual(A.dbtGap([m('BULL'), m('BEAR')]), { bull: false, bear: false, none: false, any: false });
  assert.deepEqual(A.dbtGap([m('BULL'), m('BEAR', 'to')]), { bull: false, bear: true, none: false, any: true });
  assert.deepEqual(A.dbtGap([m('BULL', 'tr'), m('BEAR', 'to')]), { bull: true, bear: true, none: true, any: true });
  // 예전 토론 여러 라운드: 한 라운드라도 받았으면 빈자리 아님
  assert.equal(A.dbtGap([{ who: 'BEAR', text: 'a' }, { who: 'BEAR', text: 'b', miss: 'to' }]).bear, false);
  assert.equal(A.dbtGap([{ who: 'BEAR', text: 'a', miss: 'er' }, { who: 'BEAR', text: 'b', miss: 'to' }]).bear, true);
  assert.equal(A.dbtGap([]).any, false); assert.equal(A.dbtGapNote(A.dbtGap([])), '');
  assert.match(A.dbtGapNote({ bull: true, bear: true, none: true, any: true }), /토론 없음.*보수적으로.*⭐ 가산점은 이번엔 안 씁니다/);
  assert.match(A.dbtGapNote({ bear: true, any: true }), /동헌.*보수적으로.*⭐ 가산점은 이번엔 안 씁니다/);
  assert.doesNotMatch(A.dbtGapNote({ bull: true, any: true }), /⭐/);
});

test('🗣 동헌 시간 초과 → 회의는 계속 · 승우가 빈자리 한 줄을 받음 · 강혁만 빠지면 다른 줄', async () => {
  mem.clear(); let P = P1();
  let llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P, { BEAR: TO }), o = io();
  let r = await A.runResearch(llm, ctx(P), o);
  assert.ok(llm.calls.includes('ACE'));
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.match(ace.user, /답을 읽지 못함 · ⏱ 시간 초과/); assert.match(ace.user, /⚠ 동헌\(사지 말자\) 답을 못 받았습니다/);
  assert.ok(o.said.some(([, t]) => /동헌\(사지 말자\) 답을 못 받았습니다/.test(t)));
  assert.equal(r.strong, false);
  // 둘 다 빠짐
  mem.clear(); P = P1();
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P, { BEAR: TO, BULL: TO }); o = io();
  await A.runResearch(llm, ctx(P), o);
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /⚠ 토론 없음: 강혁·동헌 둘 다/);
  // 둘 다 답함 → 줄 없음
  mem.clear(); P = P1();
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve')] }, P); o = io();
  await A.runResearch(llm, ctx(P), o);
  assert.doesNotMatch(llm.reqs.find(q => q.who === 'ACE').user, /⚠ (토론 없음|동헌|강혁)/);
});

test('🗣 ⭐ 가산점: 동헌이 빠지면 토론 뒤(도현·리스크·승우·매수 기준)만 끔 · 다인 요청은 그대로 (코드 모양)', () => {
  const src = read('app/js/agents.js');
  assert.match(src, /dg = dbtGap\(hist\);[^\n]*\n\s*if \(dg\.bear\) \{ strongA = false; strongRuleA = ''; \}/);
  assert.match(src, /const bar = buyBar\(ctx, strongA\);/);
  assert.match(src, /lessons, strong: strongA, /);
  assert.match(src, /riskTeamRun\(\{ llm, ctx, io, note, pick, sc, cc, strong: strongA, plan/);
  assert.match(src, /strongRuleA\.replace\('AVOID·HOLD', 'HOLD'\)/);
  assert.match(src, /passes\(\{ decision: a\.decision, ace: a, strong: strongA \}, ctx\)/);
  assert.match(src, /\(numOn \? NUM_JUDGE : ''\) \+ strongRule,/, '다인 지시문은 예전 그대로');
});

test('🔑 dbtOne: 401·403 은 위로 (회의 쉼 · 예전처럼) · 500 은 그 쪽만 실패', async () => {
  const req = { who: 'BEAR', timeoutMs: 40e3, retryMs: 25e3 };
  for (const st of [401, 403]) await assert.rejects(A.dbtOne({ ask: async () => { throw Object.assign(new Error(`HTTP ${st}`), { status: st }); } }, 'BEAR', req, true), new RegExp(String(st)));
  const r = await A.dbtOne({ ask: async () => { throw Object.assign(new Error('HTTP 500'), { status: 500 }); } }, 'BEAR', req, true);
  assert.deepEqual([r.fail, r.why], [1, 'er']);
});

test('🛡 민호 시간 초과 → 코드 판정이 찬성이어도 유동성 위험이 걸려 있으면 안전 반대 (크기 ×0.5) · 민호가 답하면 예전 그대로', async () => {
  const thin = { sf: { ...pick('x', 'x', 1000).sf, value5mVsAvg: 0.4 } }; // 거래대금 평소 0.4배 + 15분 +1.1% → no_volume (큰 위험 목록 밖 → 코드 민호는 찬성)
  const c = C.riskTeamCode(pick('KRW-AAA', '에이', 1000, thin), true, false, {});
  assert.ok(c.CONS.onCodes.includes('no_volume'), JSON.stringify(c.CONS.onCodes)); assert.equal(c.CONS.approve, true);
  mem.clear(); let P = P1(thin);
  let llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve', { size: 1 })] }, P, { CONS: TO }), o = io();
  let r = await A.runResearch(llm, ctx(P, SC), o);
  assert.ok(o.said.some(([a, t]) => a === 'NEUT' && /유동성 반대라 조건 없는 승인은 안 됨/.test(t)), JSON.stringify(o.said.filter(([a]) => a === 'NEUT')));
  assert.ok(r.ace.size_multiplier <= D.DP.hardSize + 1e-9, `${r.ace.size_multiplier}`);
  // 민호 AI 가 찬성으로 답하면 안전 반대 없음 (AI 판단을 덮지 않음)
  mem.clear(); P = P1(thin);
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve', { size: 1 })] }, P); o = io();
  await A.runResearch(llm, ctx(P, SC), o);
  assert.ok(!o.said.some(([a, t]) => a === 'NEUT' && /조건 없는 승인은 안 됨/.test(t)));
  // 위험 없는 코인 + 민호 시간 초과 → 안전 반대 없음
  mem.clear(); P = P1();
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], NEUT: [HV('approve')], ACE: [ACEV('approve', { size: 1 })] }, P, { CONS: TO }); o = io();
  await A.runResearch(llm, ctx(P, SC), o);
  assert.ok(!o.said.some(([a, t]) => a === 'NEUT' && /조건 없는 승인은 안 됨/.test(t)));
});

test('✂ 서진 답이 잘리면 다시 안 물음 → 바로 위원회 기각 · 시간 초과면 한 번 더 (예전 그대로)', async () => {
  mem.clear(); let P = P1(); let n = 0;
  let llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], ACE: [ACEV('approve')] }, P, { NEUT: () => { n++; throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); } }), o = io();
  let r = await A.runResearch(llm, ctx(P), o);
  assert.equal(n, 1, '잘림은 한 번만'); assert.equal(r.decision, 'HOLD'); assert.ok(!llm.calls.includes('ACE') || r.decision === 'HOLD');
  mem.clear(); P = P1(); n = 0;
  llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [], ACE: [ACEV('approve')] }, P, { NEUT: () => { if (n++ === 0) TO(); return { json: HV('approve'), text: '' }; } }); o = io();
  await A.runResearch(llm, ctx(P), o);
  assert.equal(n, 2, '시간 초과는 한 번 더');
});

test('📰 hkAsk: 잠깐 몰림(429·529·5xx)만 남은 시간 안에서 한 번 더 · 400·시간 초과는 안 함 · 두 번째도 실패면 위로', async () => {
  const seq = (...xs) => { const calls = []; return { calls, ask: async q => { calls.push(q); const x = xs.shift(); if (x instanceof Error) throw x; return x; } }; };
  const busy = st => Object.assign(new Error(`HTTP ${st}`), { status: st });
  for (const st of [429, 529, 503]) {
    const l = seq(busy(st), { json: { ok: 1 } });
    assert.deepEqual((await A.hkAsk(l, 'VIBE', { timeoutMs: 30e3 }, { who: 'VIBE', timeoutMs: 30e3 }, 0)).json, { ok: 1 }, String(st));
    assert.equal(l.calls.length, 2); assert.ok(l.calls[1].timeoutMs < 35e3 && l.calls[1].timeoutMs > 20e3, `${l.calls[1].timeoutMs}`);
  }
  let l = seq(busy(529), busy(529));
  await assert.rejects(A.hkAsk(l, 'NOVA', { timeoutMs: 30e3 }, { who: 'NOVA' }, 0), /529/); assert.equal(l.calls.length, 2, '딱 한 번만 더');
  l = seq(busy(400));
  await assert.rejects(A.hkAsk(l, 'NOVA', { timeoutMs: 30e3 }, { who: 'NOVA' }, 0), /400/); assert.equal(l.calls.length, 1);
  l = seq(Object.assign(new Error('시간 초과'), { timeout: true, status: 529 }));
  await assert.rejects(A.hkAsk(l, 'NOVA', { timeoutMs: 30e3 }, { who: 'NOVA' }, 0)); assert.equal(l.calls.length, 1);
  assert.doesNotMatch(read('app/js/agents.js'), /SDK 다시 보내기·이어 받기까지/, '틀린 설명은 지움');
});

test('📰 기찬 웹 검색: 전체 검색 60초 · 짧은 검색 40초 · 시간 초과 뒤엔 3분만 쉼 (오류는 10분)', async () => {
  const ON = { ...S.DEFAULT_SETTINGS, stfPlan: 'on' };
  assert.equal(F.stfAna(ON, 0, 0, {}, true).timeoutMs, 40e3); assert.equal(F.stfAna(ON, 0, 0, {}, 'full').timeoutMs, 60e3); assert.equal(F.stfAna(ON, 0, 0, {}).timeoutMs, 30e3);
  assert.match(read('app/js/agents.js'), /stfAna\(ctx\.cfg, 0, Date\.now\(\), undefined, plan\.mode === 'full' \? 'full' : true\)/);
  const c = { newsCache: null, today: '2026-12-26' };
  A.novaFailReset();
  A.novaFailed(Object.assign(new Error('시간 초과 (30초)'), { timeout: true }), c, Date.now() - 60e3);
  assert.match((await A.nova(null, c)).summary, /3분 동안 다시 안 불러요/);
  A.novaFailed(new Error('거절'), c, Date.now() - 60e3);
  assert.match((await A.nova(null, c)).summary, /10분 동안 다시 안 불러요/);
  A.novaFailReset();
});

test('⏱ 느릴 때(p90)는 시간 초과도 넣음 · 보통(p50)은 답 온 것만', () => {
  L.hlReset(); const now = Date.parse('2026-12-26T12:00:00Z');
  for (const [s, k] of [[5, 'ok'], [6, 'ok'], [7, 'ok'], [45, 'to'], [45, 'to'], [45, 'to'], [2, 'er']]) L.hlAdd('BEAR', s * 1e3, k, now - 60e3);
  const s = L.hlStats(now).BEAR;
  assert.equal(s.p50, 6); assert.equal(s.p90, 45); assert.equal(s.to, 3);
});
