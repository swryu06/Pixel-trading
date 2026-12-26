// 👔 v228.46 승우 Haiku (코드 점수 < 1.5 깊게 · ≥ 1.5 아주 깊게 · 시간 초과면 깊게로 한 번 더 · 손해면 3일 Fable · 값 · ⚙)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const H = await import('../../app/js/acehk.js');
const L = await import('../../app/js/llm.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

test('📏 점수 → 깊이: 화면 점수(소수 둘째 자리) 1.49 깊게 · 1.5 아주 깊게 · 없음 깊게 · 토큰·시간', () => {
  for (const [cs, e] of [[1.49, 'high'], [1.494, 'high'], [1.495, 'max'], [1.4999999, 'max'], [1.5, 'max'], [2.7, 'max'], [1.01, 'high'], [0.5, 'high'], [-1, 'high'], [undefined, 'high'], [null, 'high'], [NaN, 'high'], ['2', 'high']]) assert.equal(H.ahEffort(cs), e, String(cs));
  const lo = H.ahPick({ cs: 1.49 }), hi = H.ahPick({ cs: 1.5 });
  assert.deepEqual([lo.effort, lo.key, lo.maxTokens, lo.timeoutMs], ['high', 'h', 16000, 120e3]);
  assert.deepEqual([hi.effort, hi.key, hi.maxTokens, hi.timeoutMs], ['max', 'x', 32000, 180e3]);
  assert.ok(H.AH.tmo.max >= 120e3 && H.AH.tmo.high >= 120e3, '아주 깊게도 120초 이상');
  assert.equal(H.AH.model, 'claude-haiku-5-5');
  assert.equal(H.ahHead('max', 2.1), '👔 승우 Haiku 아주 깊게 (점수 2.1)');
  assert.equal(H.ahHead('high', 1.2), '👔 승우 Haiku 깊게 (점수 1.2)');
});

const fake = steps => { const calls = []; return { calls, async ask(q) { calls.push(q); const s = steps.shift(); if (s instanceof Error) throw s; return s; } }; };
const tmo = () => Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });

test('🧠 ahAsk: Haiku · adaptive · effort · max_tokens · 이 요청만 시간 초과 · Fable 깊이 칸 안 보냄', async () => {
  const l = fake([{ json: { decision: 'BUY' }, usd: 0.002, model: 'claude-haiku-5-5' }]);
  const r = await H.ahAsk(l, { system: 's', user: 'u', effort: 'high', who: 'ACE', aceCache: true, tierEffort: 'medium' }, H.ahPick({ cs: 2 }));
  const q = l.calls[0];
  assert.deepEqual([q.model, q.think, q.effort, q.maxTokens, q.timeoutMs, q.who, q.aceCache, 'tierEffort' in q], ['claude-haiku-5-5', 'adaptive', 'max', 32000, 180e3, 'ACE', true, false]);
  assert.equal(r.ah, 'max'); assert.equal(r.usd, 0.002); assert.equal(r.json.decision, 'BUY');
});

test('⏱ 아주 깊게 시간 초과·잘림 → 깊게로 한 번 더 (값 합침) · 그래도 실패면 던짐 · 깊게 실패는 다시 안 함', async () => {
  let l = fake([tmo(), { json: { decision: 'HOLD' }, usd: 0.001 }]);
  let r = await H.ahAsk(l, { who: 'ACE' }, H.ahPick({ cs: 1.5 }));
  assert.deepEqual(l.calls.map(q => [q.effort, q.maxTokens, q.timeoutMs]), [['max', 32000, 180e3], ['high', 16000, 120e3]]);
  assert.equal(r.ah, 'high'); assert.equal(r.down, 1);
  l = fake([Object.assign(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'), { usd: 0.003 }), { json: {}, usd: 0.001 }]);
  r = await H.ahAsk(l, {}, H.ahPick({ cs: 3 }));
  assert.equal(r.usd, 0.004, '잘린 요청 값도 셈');
  l = fake([tmo(), Object.assign(tmo(), { usd: 0 })]);
  await assert.rejects(H.ahAsk(l, {}, H.ahPick({ cs: 3 })), /timed out/); assert.equal(l.calls.length, 2, '두 번에서 끝');
  l = fake([tmo()]);
  await assert.rejects(H.ahAsk(l, {}, H.ahPick({ cs: 1 })), /timed out/); assert.equal(l.calls.length, 1, '깊게는 다시 안 함 (예전 실패 길)');
  l = fake([Object.assign(new Error('overloaded'), { status: 529 })]);
  await assert.rejects(H.ahAsk(l, {}, H.ahPick({ cs: 3 })), /overloaded/); assert.equal(l.calls.length, 1, '다른 오류는 그대로');
});

const mkLLM = create => { const st = {}, s = k => ({ load: () => st[k] || {}, save: m => { st[k] = m; } }); const l = new L.LLM({ apiKey: '', model: 'claude-opus-5-6', agentModels: { ACE: 'claude-fable-5-2' }, seenStore: s('seen'), gapStore: s('gaps') }); l.client = { beta: { messages: { create } } }; l.netWaits = []; return l; };
const ACE_JSON = JSON.stringify({ decision: 'BUY', confidence: 72, size_multiplier: 1, premortem: 'p', risk_codes: [], risk_evidence: '', summary: '산다 · 72' });

test('📨 실제 요청 모양 (llm.js): Haiku 5.5 · output_config.effort max · thinking adaptive · 대체 모델 없음 · 시간 초과 180초 · SDK 재시도 없음 · 깊이 칸 없음', async () => {
  const seen = [];
  const l = mkLLM(async (b, o) => { seen.push([JSON.parse(JSON.stringify(b)), o]); return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: ACE_JSON }], usage: { input_tokens: 1e6, output_tokens: 1e6 } }; });
  let cost = null; l.onCost = (usd, tok, who) => { cost = [usd, who]; };
  const r = await H.ahAsk(l, { system: 's', user: 'u', schema: { type: 'object' }, effort: 'high', who: 'ACE', aceCache: true }, H.ahPick({ cs: 1.5 }));
  const [b, o] = seen[0];
  assert.equal(b.model, 'claude-haiku-5-5'); assert.equal(b.output_config.effort, 'max'); assert.deepEqual(b.thinking, { type: 'adaptive' });
  assert.equal(b.max_tokens, 32000); assert.equal(b.fallbacks, undefined); assert.ok(!b.messages.some(m => m.role === 'system'), '끝 깊이 칸 없음');
  assert.equal(o.timeout, 180e3); assert.equal(o.maxRetries, 0);
  assert.equal(r.model, 'claude-haiku-5-5');
  // 💸 입력 100만 > 10만 → 긴 입력 값 $0.50 · $2.50 (llm.js LONG_PRICES)
  assert.equal(+r.usd.toFixed(6), 3); assert.deepEqual(cost, [r.usd, 'ACE']);
});

test('💸 값표: Haiku 5.5 $0.10/$0.50 · 10만 넘으면 $0.50/$2.50 · 캐시 읽기 10%', () => {
  assert.deepEqual(L.PRICES['claude-haiku-5-5'], [0.1, 0.5]);
  assert.deepEqual(L.LONG_PRICES['claude-haiku-5-5'], [0.5, 2.5]);
  assert.equal(+L.costUSD('claude-haiku-5-5', { input_tokens: 50_000, output_tokens: 10_000 }).toFixed(6), 0.01);
  assert.equal(+L.costUSD('claude-haiku-5-5', { input_tokens: 100_001, output_tokens: 0 }).toFixed(6), +(100_001 * 0.5 / 1e6).toFixed(6));
  assert.equal(+L.costUSD('claude-haiku-5-5', { input_tokens: 0, cache_read_input_tokens: 10_000 }).toFixed(7), 0.0001);
  assert.equal(L.cacheReadX('claude-haiku-5-5'), 0.1);
  assert.ok(H.AH_KRW.max < 140 / 10, '아주 깊게 어림도 Fable 보통(≈140원)의 1/10 아래');
});

// ── 회의 (가짜 AI · dainhk.test 와 같은 장면) ─────────────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '밀리면', risk_codes: [], risk_evidence: '', summary: '산다' };
function fakeLLM(script, picks) {
  const reqs = [];
  return {
    reqs, ready: true,
    async ask(q) {
      const { who } = q; reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'INSP' && q.bill === 'INSPH') throw new Error('그림자 안 씀');
      else if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j), usd: 0.001, model: q.model || 'claude-fable-5-2' };
    },
  };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 30000, dainHk: 'off', ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0, aiSide: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const meet = async (cfg = {}) => { const P = [pick('KRW-AAA', '에이', 1000)]; const llm = fakeLLM({ AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] }, P), w = io(); const r = await A.runResearch(llm, ctx(P, cfg), w); return { r, llm, w }; };

test('🏛 실제 회의: ⚙ 켬(기본)이면 승우 결재가 Haiku · 점수별 깊이 · 결과에 ace hk · 기록 · 노트 한 줄 · Fable 깊이 기록 안 함', async () => {
  mem.clear();
  assert.equal(S.DEFAULT_SETTINGS.aceHk, 'on');
  assert.equal(S.DEFAULT_SETTINGS.agentModels.ACE, 'claude-fable-5-2', '설정 기본 모델은 그대로 (부를 때 Haiku 로)');
  const { r, llm, w } = await meet();
  const q = llm.reqs.filter(x => x.who === 'ACE');
  assert.equal(q.length, 1);
  const row = r.board.find(b => b.market === 'KRW-AAA'), e = H.ahEffort(row?.cs);
  assert.equal(q[0].model, 'claude-haiku-5-5'); assert.equal(q[0].think, 'adaptive'); assert.equal(q[0].effort, e); assert.equal(q[0].maxTokens, H.AH.maxTok[e]); assert.equal(q[0].timeoutMs, H.AH.tmo[e]);
  assert.equal(q[0].tierEffort, undefined, 'Fable 깊이 칸 없음');
  assert.equal(r.ace.ace, 'hk'); assert.equal(r.ace.aH, H.AH_KEY[e]); assert.equal(r.ace.aT, undefined, 'Fable 깊이 글자 안 붙음 (점수대 성적 안 섞음)');
  const lg = H.ahLog(); assert.equal(lg.length, 1); assert.equal(lg[0].m, 'KRW-AAA'); assert.equal(lg[0].e, H.AH_KEY[e]);
  const n = w.notes.filter(([a]) => a === 'ACE').map(([, x]) => JSON.stringify(x)).join('\n');
  assert.match(n, /👔 승우 Haiku (깊게|아주 깊게) \(점수 [^)]+\) · Haiku 결재 0건 합계 /);
  // ⚙ 끔 → 예전 (설정 모델 · Fable 점수별 깊이)
  mem.clear();
  const off = await meet({ aceHk: 'off' });
  const q2 = off.llm.reqs.find(x => x.who === 'ACE');
  assert.equal(q2.model, undefined); assert.ok(['low', 'medium', 'high'].includes(q2.tierEffort)); assert.equal(off.r.ace.ace, undefined); assert.equal(H.ahLog().length, 0);
  // ↩ 쉬는 중 → Fable
  mem.clear(); S.save(H.AH.st, { ph: 'rest', until: Date.now() + DAY });
  const rest = await meet();
  assert.equal(rest.llm.reqs.find(x => x.who === 'ACE').model, undefined, '쉬는 중엔 Fable');
});

test('⚡ 대기 작전 결재 · 눌림 재확인도 Haiku (작전의 cs 로 깊이)', async () => {
  mem.clear();
  const PKw = { market: 'KRW-AAA', name: '에이', ticker: { price: 995, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, price: 995 }, sf: { price: 995, m5: { rsi14: 55, atrPct: 0.5 } }, book: { spreadPct: 0.05 } };
  for (const [cs, e] of [[1.49, 'high'], [1.5, 'max'], [undefined, 'high']]) {
    const bodies = [];
    const l = mkLLM(async (b, o) => { bodies.push([JSON.parse(JSON.stringify(b)), o]); return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: ACE_JSON }], usage: { input_tokens: 100, output_tokens: 300 } }; });
    const c = { cfg: { ...S.DEFAULT_SETTINGS, riskTeam: false, usdKrw: 1000 }, needConf: 65, day: { trades: 0, realized: 0 }, openCount: 0, agentLessons: () => [], agentRules: () => [] };
    const w = { market: 'KRW-AAA', name: '에이', entry: 995, ref: 1000, kind: 'dip', setAt: Date.now() - 60e3, conf: 72, zen: { thesis: 't', invalidation: 'i', conviction: 72 }, bull: '', bear: '', ...(cs === undefined ? {} : { cs }) };
    const r = await A.waitReview(l, c, w, PKw, { stop_price: 985, target_price: 1010 }, { say() {}, busy() {}, note() {} });
    const ace = bodies.filter(([b]) => b.model === 'claude-haiku-5-5');
    assert.equal(ace.length, 1, `cs ${cs}`); assert.equal(ace[0][0].output_config.effort, e); assert.equal(ace[0][1].timeout, H.AH.tmo[e]);
    assert.equal(r.aT, undefined);
    const r2 = await A.recheckWait(l, c, w, PKw);
    const b2 = bodies.at(-1)[0];
    assert.equal(b2.model, 'claude-haiku-5-5'); assert.equal(b2.output_config.effort, e); assert.equal(r2.ace, 'hk');
    assert.equal(H.ahLog().at(-1).mno, undefined, '🔧 재확인은 회의 번호 없음 (남의 회의 거래와 안 엮음)');
  }
});

// ── 자동 복귀 ────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-01T00:00:00Z');
const tr = (i, pct, o = {}) => ({ mno: 100 + i, market: 'KRW-AAA', pct, pnl: pct * 1000, at: new Date(T0 + i * 3600e3).toISOString(), mode: 'live', ...o });
const seed = (hk, fab) => {
  mem.clear();
  S.save(H.AH.log, hk.map(t => ({ at: Date.parse(t.at) - 60e3, m: t.market, mno: t.mno, e: 'x' })));
  return [...fab, ...hk];
};

test('↩ 최근 10건 합 < 0 이고 평균이 Fable 최근 20건 평균보다 나쁨 → 3일 Fable (한 번 말함) → 그 뒤 다시 Haiku · 그 뒤 거래만', () => {
  const fab = Array.from({ length: 25 }, (_, i) => tr(i, 0.1, { aT: 'm' }));
  const hk = Array.from({ length: 10 }, (_, i) => tr(50 + i, -0.2));
  const all = seed(hk, fab), now = T0 + 100 * 3600e3;
  assert.deepEqual(H.ahBase(all), { n: 20, mean: 0.1 });
  const r = H.ahTrades(all); assert.equal(r.rn, 10); assert.equal(r.rsum, -2); assert.equal(r.rmean, -0.2);
  const t = H.ahTick({}, () => all, now);
  assert.ok(t?.say); assert.match(t.say, /최근 10건 합 -2%.*3일 Fable/);
  assert.equal(H.ahUse({}, now + 1000), false, '쉬는 중엔 Fable'); assert.equal(H.ahTick({}, all, now + 1000), null, '한 번만 말함');
  assert.match(H.ahLine({}, all, now + 1000), /손해라 Fable 로 쉬는 중/);
  const later = now + 3 * DAY + 1;
  assert.equal(H.ahUse({}, later), true, '3일 뒤 다시 Haiku');
  assert.equal(H.ahTick({}, all, later), null); assert.equal(H.ahState().ph, 'on'); assert.equal(H.ahState().from, now + 3 * DAY);
  assert.equal(H.ahTrades(all, H.ahLog(), { from: H.ahState().from }).n, 0, '그 뒤 거래만 셈');
  assert.equal(H.ahTick({}, all, later + 1), null, '예전 손해로 다시 안 쉼');
});

test('↩ 안 되돌림: 9건 · 합 ≥ 0 · Fable 보다 나음 · 모의(dry) 거래 · ⚙ 끔 · Fable 기록 없으면 0 과 비교', () => {
  const fab = Array.from({ length: 20 }, (_, i) => tr(i, -0.5, { aT: 'h' }));
  let all = seed(Array.from({ length: 9 }, (_, i) => tr(50 + i, -0.2)), fab);
  assert.equal(H.ahTick({}, all, T0 + 200 * 3600e3), null, '9건');
  all = seed(Array.from({ length: 10 }, (_, i) => tr(50 + i, i ? -0.1 : 1)), fab);
  assert.equal(H.ahTick({}, all, T0 + 200 * 3600e3), null, '합 ≥ 0');
  all = seed(Array.from({ length: 10 }, (_, i) => tr(50 + i, -0.2)), fab);
  assert.equal(H.ahTick({}, all, T0 + 200 * 3600e3), null, 'Fable 평균(-0.5)보다 나음');
  all = seed(Array.from({ length: 10 }, (_, i) => tr(50 + i, -0.2, { mode: 'dry' })), []);
  assert.equal(H.ahTick({}, all, T0 + 200 * 3600e3), null, '모의 거래는 안 셈');
  all = seed(Array.from({ length: 10 }, (_, i) => tr(50 + i, -0.2)), []);
  assert.equal(H.ahTick({ aceHk: 'off' }, all, T0 + 200 * 3600e3), null, '⚙ 끔');
  assert.ok(H.ahTick({}, all, T0 + 200 * 3600e3)?.say, 'Fable 기록 없음 → 0 과 비교 (손해면 되돌림)');
  assert.ok(H.ahRevertOk({ rn: 10, rsum: -1, rmean: -0.1 }, { mean: null }));
  assert.ok(!H.ahRevertOk({ rn: 10, rsum: -1, rmean: -0.1 }, { mean: -0.2 }));
});

test('📋 현황판 · 승우 카드 한 줄 · ☁️ 서버 값 (stSlice ah → 폰 ahIn)', async () => {
  const hk = Array.from({ length: 3 }, (_, i) => tr(50 + i, 0.4));
  const all = seed(hk, []);
  S.save(H.AH.log, [...H.ahLog(), { at: T0, m: 'KRW-BBB', mno: 1, e: 'x', cs: 2.1 }]);
  assert.match(H.ahLine({}, all, T0), /^👔 승우 Haiku 아주 깊게 \(점수 2\.1\) · Haiku 결재 3건 합계 \+1\.2%/);
  assert.equal(H.ahSay('high', 1.2, all), '👔 승우 Haiku 깊게 (점수 1.2) · Haiku 결재 3건 합계 +1.2%');
  assert.match(H.ahLine({ aceHk: 'off' }, all), /⚙ 끔/);
  const sl = H.ahSlim(all, T0);
  assert.deepEqual(sl, { ph: 'on', n: 3, sum: 1.2, e: 'x', cs: 2.1 });
  assert.match(H.ahLine({}, [], T0, sl), /아주 깊게 \(점수 2\.1\) · Haiku 결재 3건 합계 \+1\.2%/, '서버 모드 폰은 서버 값');
  assert.equal(H.ahIn(null), null); assert.deepEqual(H.ahIn({ ph: 'x', n: 'a', sum: 'b' }), { ph: 'on', n: 0, sum: 0 });
  const SH = await import('../../app/js/srvhost.js');
  const out = SH.stSlice({ st: { positions: [], day: {} }, cfg: { mode: 'live' }, equity: () => 0 }, { trades: all, now: T0 });
  assert.deepEqual(out.ah, sl);
  assert.match(read('app/js/viewer.js'), /st\.ah = ahIn\(M\.ah\) \|\| undefined;/);
  assert.match(read('app/js/main.js'), /ahHtml\(engine\.cfg, J\.trades\(\), Date\.now\(\), S\.srvView\(\) \? engine\.st\.ah : null\)/);
  assert.match(read('app/js/main.js'), /k === 'ACE' && engine\.cfg\?\.aceHk !== 'off'/, '승우 카드');
  const K = await import('../../app/js/kit.js');
  const chip = c => (K.kitRows(c, { today: '2026-12-25' }).find(x => x[x.length - 1] === 'acemodel') || [])[1];
  assert.match(String(chip({ ...S.DEFAULT_SETTINGS })), /^Haiku 5\.5/);
  assert.match(String(chip({ ...S.DEFAULT_SETTINGS, aceHk: 'off' })), /^Fable 5\.2/);
});

test('⚙ 네 곳 (기본 · 설정 줄 · 화면 칸 · 읽기/저장) · v177 길이 · 백업 키 · sw · 다른 승우 일은 그대로', async () => {
  assert.equal(S.DEFAULT_SETTINGS.aceHk, 'on');
  const SU = await import('../../app/js/settingsui.js');
  const html = read('app/index.html'), main = read('app/js/main.js'), su = read('app/js/settingsui.js');
  assert.match(html, /<select name="aceHk"><option value="on">켬[^<]*<\/option><option value="off">끔/);
  assert.match(main, /f\.elements\.aceHk\.value = c\.aceHk === 'off' \? 'off' : 'on'/);
  assert.match(main, /c\.aceHk = f\.elements\.aceHk\.value === 'off' \? 'off' : 'on'/);
  const row = su.match(/aceHk: \['crew', '([^']+)', '([^']+)'\]/);
  assert.ok(row); assert.ok([...row[1]].length <= 24, row[1]); assert.ok([...row[2]].length <= 40, row[2]);
  assert.ok(SU && typeof SU === 'object');
  for (const k of ['aceHkSt', 'aceHkLog']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/sw.js'), /'js\/acehk\.js'/);
  const ag = read('app/js/agents.js');
  assert.match(read('app/js/review.js'), /who: 'ACE', bill: 'ACE_REV'/, '복기는 그대로 (설정 모델)');
  assert.equal((ag.match(/ahAsk\(llm, q, ah\)/g) || []).length, 3, '회의 결재 · 대기 작전 결재 · 눌림 재확인');
  assert.ok(!/ahAsk/.test(read('app/js/review.js')));
  assert.match(read('app/README.md').split('\n## ')[3], /^v228\.60 👔 승우 Haiku \(코드 점수 1\.5 아래 깊게 · 1\.5 이상 아주 깊게 · 손해면 Fable 로 자동 복귀\)/); // 합친 뒤: ➕ v228.62 · ⏳ v228.61 가 위
});

test('🔧 v228.46 검사: 승우 카드 · Fable 로 쉬는 중이면 Haiku 라고 안 씀 (폰 · ☁️ 서버 값)', () => {
  const hk = Array.from({ length: 3 }, (_, i) => tr(50 + i, 0.4));
  const all = seed(hk, []);
  assert.match(H.ahCard({}, all, T0), /^👔 승우 Haiku 아주 깊게 \(점수 —\) · Haiku 결재 3건 합계 \+1\.2%$/);
  assert.equal(H.ahCard({ aceHk: 'off' }, all, T0), '');
  const until = T0 + 3 * DAY;
  S.save(H.AH.st, { ph: 'rest', until, offAt: T0 });
  const c = H.ahCard({}, all, T0 + 1000);
  assert.match(c, /^👔 승우 Fable 결재 \(Haiku 손해라 쉬는 중 ~.+\) · Haiku 결재 3건 합계 \+1\.2%$/); assert.doesNotMatch(c, /Haiku 깊게/);
  assert.match(H.ahCard({}, [], T0, { ph: 'rest', until, n: 10, sum: -2 }), /^👔 승우 Fable 결재 .* 10건 합계 -2%$/, '서버 모드 폰');
  assert.match(read('app/js/main.js'), /ahCard\(engine\.cfg, J\.trades\(\), Date\.now\(\), S\.srvView\(\) \? engine\.st\.ah : null\)/);
  const ag = read('app/js/agents.js'), rc = ag.slice(ag.indexOf('export async function recheckWait'), ag.indexOf('export async function recheckWait') + 3000);
  assert.match(rc, /ahMark\(\{ m: pick\.market, e: r0\.ah, cs: w\?\.cs \}\)/, '재확인 ahMark 에 mno 없음');
});
