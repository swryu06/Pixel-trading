// 💾 v226.27 승우·강혁 AI 캐시: 같은 내용 · 순서(블록 나눔)와 캐시 표시 자리만
//  실제 runResearch → 실제 LLM.ask → 가짜 client 가 받은 요청 본문을 회의 두 번(20분 간격) 모아 비교 (API 호출 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const J = await import('../../app/js/journal.js');
const S = await import('../../app/js/store.js');
const { LLM } = await import('../../app/js/llm.js');

// 토큰 어림 (한글 ≈ 글자당 1 · 나머지 ≈ 3.2글자당 1) · 모델별 캐시 최소 길이 (Opus/Sonnet 5.x 는 512 · 그보다 짧으면 표시해도 조용히 캐시 안 됨)
const tok = s => { let h = 0, o = 0; for (const ch of String(s)) { if (/[\uac00-\ud7a3]/.test(ch)) h++; else o++; } return Math.round(h + o / 3.2); };
const MIN_TOK = model => /claude-(opus|sonnet|haiku|fable)-5/.test(model) ? 512 : 1024;
// 요청 블록 줄 세우기: system → user (캐시 순서 그대로)
const blocks = b => [...(b.system || []), ...b.messages.flatMap(m => typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content)];
const marks = b => blocks(b).map((x, i) => x.cache_control ? i : -1).filter(i => i >= 0);
// i 번째 블록까지 앞부분 (캐시 표시는 빼고 글자만 · 모델·생각 설정·답 형식 포함)
const upTo = (b, i) => JSON.stringify([b.model, b.output_config, b.thinking || null, blocks(b).slice(0, i + 1).map(x => x.text)]);

async function capture(gapMin = 20, n = 2) {
  mem.clear();
  let NOW = Date.parse('2026-12-25T03:00:00Z'); const realNow = Date.now; Date.now = () => NOW;
  try {
    const store = {}, mk = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } });
    const llm = new LLM({ apiKey: '', model: DEFAULT_SETTINGS.model, agentModels: { ...DEFAULT_SETTINGS.agentModels }, seenStore: mk('seen'), gapStore: mk('gaps') });
    const bodies = []; let cur = null, meet = 0;
    const none = { metric: 'none', op: '>=', thr: 0 }, it = (view, ev) => [{ market: 'KRW-AAA', score: 1.5, view, evidence: [`${ev} 1`] }];
    const reply = who => {
      if (who === 'VIBE') return { regime: 'risk_on', summary: 'VIBE-SUM', evidence: ['VIBE-MKT-EV'], items: it('VIBE-VIEW', 'VIBE-EV') };
      if (['TARO', 'DIANA', 'LEVI'].includes(who)) return { summary: who, items: it(who + '-VIEW', who + '-EV') };
      if (who === 'NOVA') return { summary: 'NOVA', mood: '', news: [], items: [] };
      if (who === 'BULL' || who === 'BEAR') return { conclusion: who + ' 결론', text: who + ' 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      if (who === 'ZEN') return { verdict: 'BUY', conviction: 70, bull_best: 'b', bear_best: 'r', risk_codes: [], risk_evidence: '', thesis: 't', key_evidence: [], invalidation: 'i', summary: '판정' };
      if (who === 'BLITZ') return { stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' };
      if (['AGGR', 'NEUT', 'CONS'].includes(who)) return { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1, premortem: 'p' };
      if (who === 'ACE') return { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' };
      return {};
    };
    llm.client = { beta: { messages: { create: async body => {
      bodies.push({ meet, who: cur, body: JSON.parse(JSON.stringify(body)) });
      return { model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply(cur)) }], usage: { input_tokens: 10, output_tokens: 10 } };
    } } } };
    const ai = { caches: true, models: w => llm.modelFor(w), ask: o => { cur = o.who; return llm.ask(o); } };
    const PK = p => ({ market: 'KRW-AAA', name: '에이', ticker: { price: p, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: p }, q: 0.5, sim: null, book: { spreadPct: 0.05 },
      sf: { price: p, ret5m: 0.4 + p / 1e4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, kimchi: 1.1 });
    const ctx = k => ({
      cfg: { ...DEFAULT_SETTINGS, relayUrl: '', relayIP: '', strongFast: false }, snap: { picks: [PK(1000 + k * 7)], market: { btcKimchi: 0.9 } }, day: { trades: 2, realized: 0 }, openCount: 0,
      window: '21:00', minutesLeft: 150 - k * 6, today: '2026-12-25', btc15: 0.1, needConf: 65, reMin: () => null,
      weights: { ACE: { n: 20, w: 1.1, rank: 2 }, BULL: { n: 20, w: 1 }, BEAR: { n: 20, w: 1 } },
      agentLessons: a => [{ date: '2026-12-20', market: 'KRW-BBB', outcome: '손실', text: `${a} 지난 교훈 문장 하나` }], agentRules: a => [{ text: `${a} 수칙`, label: 'x', check: 'y' }],
      talkLines: ['공유 기억 한 줄'],
      newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    });
    const io = { say() {}, busy() {}, note() {}, recall: () => [] };
    for (let k = 0; k < n; k++) { meet = k; await A.runResearch(ai, ctx(k), io); NOW += gapMin * 60e3; }
    return bodies;
  } finally { Date.now = realNow; }
}
const of = (B, who, k) => B.find(x => x.who === who && x.meet === k)?.body;

test('🐂 강혁: 공통 규칙 → [회의 자료] 고정 설명(1시간 ◆) → 바뀌는 자료(5분 ◆) · 두 회의의 1시간 앞부분이 글자 하나까지 같고 최소 길이 넘음', async () => {
  const B = await capture(20, 3);
  const b1 = of(B, 'BULL', 1), b2 = of(B, 'BULL', 2);
  assert.ok(b1 && b2, '숫자 토론 요청이 잡힘');
  for (const b of [b1, b2]) {
    assert.equal(b.system.length, 4, '규칙 · 고정 설명 · 자료 · 머리말');
    assert.equal(b.system[0].cache_control, undefined, '1시간 표시는 규칙 끝이 아니라 고정 설명 끝으로');
    assert.deepEqual(b.system[1].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.equal(b.system[1].text, `[회의 자료]\n${A.NUM_GUIDE}`);
    assert.deepEqual(b.system[2].cache_control, { type: 'ephemeral' });
    assert.match(b.system[2].text, /^\n대상: /);
    assert.equal(b.system[3].cache_control, undefined);
    assert.ok(marks(b).length <= 4);
  }
  // 1시간 ◆ 까지는 회의가 달라도 같음 (가격·남은 시간은 밖) · 5분 ◆ 자료는 회의마다 다름(정상: 동헌이 읽음)
  const [h1] = marks(b2);
  assert.equal(upTo(b1, h1), upTo(b2, h1));
  assert.notEqual(upTo(b1, h1 + 1), upTo(b2, h1 + 1));
  const stable = b2.system.slice(0, 2).map(x => x.text).join('');
  assert.ok(tok(stable) >= MIN_TOK(b2.model), `강혁 고정 앞부분 ≈${tok(stable)} 토큰 ≥ ${MIN_TOK(b2.model)}`);
  assert.ok(tok(stable) - tok(b2.system[0].text) >= 200, '고정 설명(≈260 토큰)이 캐시로 읽히는 쪽에 들어옴');
  // 같은 회의 동헌은 강혁이 올린 자료 ◆ 까지 글자 하나까지 같음
  const r2 = of(B, 'BEAR', 2), [, d] = marks(b2);
  assert.equal(upTo(b2, d), upTo(r2, d));
});

test('🐂 블록만 나눔: 이어 붙인 지시문 글자 = 예전(고정 설명을 자료에 붙인) 요청과 같음 · 사용자 메시지 그대로', () => {
  const ctx = { cfg: { ...DEFAULT_SETTINGS, style: 'scalp', schedule: { ...DEFAULT_SETTINGS.schedule, always: false } }, window: '21:00', minutesLeft: 120, weights: {}, snap: { picks: [] } };
  const sh = `${A.NUM_GUIDE}\n대상: 에이 (KRW-AAA)\n숫자표 (코드 계산):\nr15 (15분 수익, %): 1.1\n분석 직원 결과:\n- 민재: 오름`;
  for (const side of ['BULL', 'BEAR']) {
    const q = A.numDebateReq(side, ctx, sh);
    assert.equal(q.fix, A.NUM_GUIDE); assert.equal(q.shared, sh, '요청의 회의 자료 글은 그대로 (떼는 건 build 가 블록으로만)');
    for (const now of [0, 60e3]) {
      const l1 = new LLM({ apiKey: '', model: 'claude-sonnet-5-6' }), l2 = new LLM({ apiKey: '', model: 'claude-sonnet-5-6' });
      const a = l1.build(q.system, q.user, 0, q.shared, q.lead, q.fix), o = l2.build(q.system, q.user, 0, sh, q.lead);
      assert.equal(a.system.length, o.system.length + 1, '블록 하나 더 (고정 설명)');
      if (now) { const a2 = l1.build(q.system, q.user, now, q.shared, q.lead, q.fix); assert.deepEqual(a2.system[1].cache_control, { type: 'ephemeral', ttl: '1h' }); l2.build(q.system, q.user, now, sh, q.lead); }
      assert.equal(a.system.map(x => x.text).join(''), o.system.map(x => x.text).join(''), side);
      assert.deepEqual(a.messages, o.messages);
    }
  }
  // 자료가 고정 설명으로 시작하지 않으면(예전 테스트 자료 등) 예전처럼 한 블록 · 자료가 없거나 설명뿐이어도 예전 그대로
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-6' });
  assert.deepEqual(l.build('s', 'u', 0, '[숫자표 읽는 법]\n대상: 에이', 'L', A.NUM_GUIDE).system.map(x => x.text), ['L', '[회의 자료]\n[숫자표 읽는 법]\n대상: 에이', 's']);
  assert.deepEqual(l.build('s', 'u', 0, 'G', 'L', 'G').system.map(x => x.text), ['L', '[회의 자료]\nG', 's']);
  assert.deepEqual(l.build('s', 'u', 0, '', 'L', 'G').system.map(x => x.text), ['L\ns']);
});

test('🐂 hot 판단은 [규칙 + 고정 설명] 전체로: 설명이 바뀌면 1시간 표시 안 붙임 (헛저장 없음)', () => {
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-6' });
  l.build('머리말', 'u', 0, 'G1\n자료1', '규칙', 'G1');
  assert.deepEqual(l.build('머리말', 'u', 60e3, 'G1\n자료2', '규칙', 'G1').system[1].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.equal(l.build('머리말', 'u', 120e3, 'G2\n자료3', '규칙', 'G2').system[1].cache_control, undefined);
});

test('🧑‍⚖️ 승우: 두 회의 요청이 캐시 표시마다 앞부분이 글자 하나까지 같음 · 첫 표시까지 최소 길이 넘음 · 표시 4개 이하', async () => {
  const B = await capture(20, 6);
  const aces = B.filter(x => x.who === 'ACE').map(x => x.body);
  assert.ok(aces.length >= 5);
  const marked = aces.filter(b => marks(b).length);
  assert.ok(marked.length >= 2, '간격 기록이 쌓이면 캐시 표시');
  for (let i = 1; i < aces.length; i++) {
    const a = aces[i - 1], b = aces[i];
    for (const m of marks(b)) assert.equal(upTo(a, m), upTo(b, m), `회의 ${i} 표시 ${m}`);
  }
  for (const b of marked) {
    assert.ok(marks(b).length <= 4);
    const first = blocks(b).slice(0, marks(b)[0] + 1).map(x => x.text).join('');
    assert.ok(tok(first) >= MIN_TOK(b.model), `승우 고정 지시문 ≈${tok(first)} 토큰`);
    // 매번 바뀌는 것(가격·남은 시간)은 마지막 표시 뒤
    const pre = blocks(b).slice(0, marks(b).at(-1) + 1).map(x => x.text).join('');
    assert.doesNotMatch(pre, /남은 시간은 \d+분|KRW-AAA/);
  }
});

test('📅 캐시 카드: 저장 %는 저장 기록(wr)이 있는 날의 입력으로만 나눔 (예전 날 섞여도 작게 안 보임) · 읽기 %는 그대로', () => {
  mem.clear();
  S.save('aicache', { '2026-12-19': { BULL: { in: 6000, read: 0, n: 6 } } }); // v225.4 전: wr 기록 없음
  assert.equal(J.cacheByAgent('2026-12-18').BULL.wrPct, null, '저장 기록이 하나도 없으면 —');
  J.addCache('2026-12-25', 'BULL', { input_tokens: 300, cache_read_input_tokens: 400, cache_creation_input_tokens: 300 });
  const c = J.cacheByAgent('2026-12-18');
  assert.equal(c.BULL.in, 7000);
  assert.equal(c.BULL.wrPct, 30, '300 / 1000 (예전 방식이면 300 / 7000 = 4%)');
  assert.equal(c.BULL.pct, 6, '읽기 % = 400 / 7000 (7일 섞임 그대로)');
  assert.equal(J.cacheByAgent('2026-12-25').BULL.pct, 40, '오늘만: 400 / 1000');
});
