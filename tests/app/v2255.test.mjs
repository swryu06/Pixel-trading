// 💾 v225.5 승우 캐시 올리기: 내용은 그대로, 순서와 캐시 시간만
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { LLM, dyn, late, splitSystem, chooseTtl, ACE_TTL } = await import('../../app/js/llm.js');
const { preamble, withGuide, NUM_JUDGE, NUM_ACE, runResearch } = await import('../../app/js/agents.js');
const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');

// 승우 결재 회의 자료 (수칙·교훈·채점·과외·공유 기억 · 남은 시간 · ⭐ · 장면 · 숫자 토론)
const ctxOf = minutesLeft => ({
  cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', schedule: { ...DEFAULT_SETTINGS.schedule, always: false } }, window: '21:00', minutesLeft,
  agentRules: () => [{ text: '거래대금 없는 돌파는 작게', label: '수칙 A', check: '30건' }],
  agentLessons: () => [{ support: 3, date: '2026-12-20', market: 'KRW-AAA', outcome: '손실', text: '꼭대기 추격 금지' }],
  weights: { ACE: { n: 12, up: { n: 6, hit: 60 }, down: { n: 6, hit: 40 }, rank: { ic: 0.05, n: 60 } } },
  tutor: { by: { ACE: { lines: ['🎯 과외: 거래대금 확인'] } } }, talkLines: ['🗣 공유 기억(증명): 아침엔 작게'],
});
const aceSystem = (ctx, strong, scene) => withGuide(preamble('ACE', ctx)) + '\n회사의 최종 판정을 내립니다. BUY 또는 HOLD 와 크기를 정합니다.' + late(NUM_JUDGE) + dyn(strong) + ' 아래 지침을 따르세요.' + dyn(scene);
const fx = [
  { sys: aceSystem(ctxOf(120), '⭐ 점수 31점 (기준 25)', '🔁 비슷한 장면: 3번 중 2번 맞음'), user: '리스크 자료: 에이 1000원 · RSI 62\n\n토론:\n강혁 사자 · 동헌 말자', at: 0 },
  { sys: aceSystem(ctxOf(108), '⭐ 점수 40점 (기준 25)', '🔁 비슷한 장면: 1번 중 0번 맞음'), user: '리스크 자료: 비 52000원 · RSI 71\n\n토론:\n강혁 강하게 사자', at: 12 * 60e3 },
];
// 캐시 표시(마지막 ◆)까지의 요청 앞부분을 글자 그대로
function prefix(b) {
  const blocks = [...b.system.map(x => ['s', x]), ...(Array.isArray(b.messages[0].content) ? b.messages[0].content : [{ text: b.messages[0].content }]).map(x => ['u', x])];
  const last = blocks.map(([, x]) => !!x.cache_control).lastIndexOf(true);
  return JSON.stringify(blocks.slice(0, last + 1));
}
const fullText = b => [...b.system.map(x => x.text), ...(Array.isArray(b.messages[0].content) ? b.messages[0].content.map(x => x.text) : [b.messages[0].content])].join('\n');
// 내용 조각: 줄 단위 (숫자 토론 설명은 자리만 옮겼으니 따로 세고 빼서 비교)
const sections = t => { const n = t.split(NUM_JUDGE.trim()).length - 1; return [`숫자 토론 설명 ×${n}`, ...t.split(NUM_ACE).join('').split(NUM_ACE.trim()).join('').split(NUM_JUDGE).join('').split(NUM_JUDGE.trim()).join('').split('\n').map(s => s.trim()).filter(Boolean)].sort(); };

test('💾 승우 요청 두 번 (시장 자료·남은 시간 다름): 캐시 표시까지 앞부분이 글자 그대로 같음 · 고정 지시문 맨 앞 · 회의 자료는 뒤', () => {
  const llm = new LLM({ model: 'claude-opus-5-5' });
  llm.buildAce(fx[0].sys, fx[0].user, 0, 0.05); llm.buildAce(fx[1].sys, fx[1].user, 10 * 60e3, 0.05);
  const a = llm.buildAce(fx[0].sys, fx[0].user, 20 * 60e3, 0.05), b = llm.buildAce(fx[1].sys, fx[1].user, 30 * 60e3, 0.05);
  assert.ok(a.system[0].cache_control && b.system[0].cache_control, '캐시 표시');
  assert.notEqual(fullText(a), fullText(b));
  assert.equal(prefix(a), prefix(b));
  assert.doesNotMatch(prefix(b), /남은 시간은 \d|⭐ 점수 \d|비슷한 장면:|RSI [67]/, '매번 바뀌는 것은 캐시 표시 뒤');
  assert.match(prefix(b), /거래대금 없는 돌파는 작게[\s\S]*꼭대기 추격 금지/, '드물게 바뀌는 수칙·교훈은 캐시 안');
  const u = b.messages[0].content;
  assert.equal(u.filter(x => x.cache_control).length, 2, '드문 묶음 · 가끔 묶음 각각 표시 (하나가 바뀌어도 앞 묶음은 그대로 읽음)');
  assert.ok(b.system.length + u.length <= 6 && [...b.system, ...u].filter(x => x.cache_control).length <= 4, '캐시 표시 4개 한도');
  assert.match(u.at(-1).text, /RSI 71/); assert.match(u.at(-1).text, /남은 시간은 108분/);
  assert.equal(b.system.length, 1, '숫자 토론 설명은 system 밖');
  assert.match(u.at(-1).text, new RegExp('^\\n\\n' + NUM_JUDGE.trim().slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), '숫자 토론 설명은 캐시 표시 뒤 매번 바뀌는 묶음 맨 앞');
  assert.ok(u.at(-1).text.indexOf(NUM_JUDGE.trim()) < u.at(-1).text.indexOf('남은 시간은') && u.at(-1).text.indexOf('남은 시간은') < u.at(-1).text.indexOf('리스크 자료'), '설명 → 매번 바뀌는 줄 → 회의 자료');
  assert.ok(b.system[0].text.length > 2000, `고정 지시문이 최소 캐시 길이(512토큰)를 넉넉히 넘음: ${b.system[0].text.length}자`);
});

test('💾 내용 그대로: 예전 요청과 새 요청의 내용 조각 묶음이 같음 · 다른 직원은 예전과 글자 하나 안 다름', () => {
  for (const f of fx) {
    const old = new LLM({ model: 'claude-opus-5-5' }).build(f.sys, f.user, f.at);
    const nw = new LLM({ model: 'claude-opus-5-5' }).buildAce(f.sys, f.user, f.at, 0.05);
    assert.deepEqual(sections(fullText(nw)), sections(fullText(old)));
    assert.equal(old.messages[0].content.slice(0, 7), '[지금 상황]');
    assert.ok(nw.messages[0].content.map(x => x.text).join('').startsWith('[지금 상황]\n'));
    assert.match(nw.messages[0].content.map(x => x.text).join(''), /\n\n리스크 자료/, '회의 자료는 맨 끝 (예전처럼 [지금 상황] 뒤)');
  }
  // 다른 직원(ZEN): dynS 로 바꿔도 예전 dyn 과 같은 글
  const z = splitSystem(preamble('ZEN', { ...ctxOf(60), weights: { ZEN: ctxOf(60).weights.ACE } }));
  assert.equal(z.moved[0], '📚 당신의 개인 수칙 (대표 승우가 복기 회의에서 전체 거래 기록으로 확인한 것. 꼭 지키되, 지금 데이터가 수칙과 분명히 다르면 그 이유를 근거로 말하세요):\n1. 거래대금 없는 돌파는 작게 (근거: 수칙 A · 30건)');
  assert.ok(!z.stat.includes('\u2063'));
  const inl = splitSystem('A' + late(' L') + 'B');
  assert.deepEqual(inl, { stat: 'A LB', moved: [] }, '승우 캐시 밖에선 late 문장은 제자리');
});

test('💾 캐시 시간 고르기 (실제 값: 1시간 저장 2배 · 5분 저장 1.25배 · 읽기 readX)', () => {
  assert.equal(chooseTtl([10, 12], 0.1).ttl, null, '간격 기록 3개 전엔 안 고름');
  const t10 = chooseTtl([9, 10, 11, 10, 12], 0.1);
  assert.equal(t10.ttl, '1h'); assert.ok(Math.abs(t10.c1h - 0.1) < 1e-12); assert.equal(t10.c5, 1.25);
  assert.equal(chooseTtl([2, 3, 4, 2], 0.1).ttl, '5m', '5분 안에 다시 부르면 1시간 쓸 이유 없음');
  assert.equal(chooseTtl([70, 90, 120], 0.1).ttl, 'none', '늘 식으면 저장 값만 버림');
  // 1시간이 싼지 기대값으로: 간격 10분 둘 · 70분 둘 → 1h = (0.1+0.1+2+2)/4 = 1.05 · 5m = 1.25 → 1h (가운데 40분)
  //  → 1h 1.05 는 캐시 안 씀(1)보다 비쌈 → 'none'
  const mix = chooseTtl([10, 10, 70, 70], 0.1); assert.equal(mix.ttl, 'none'); assert.ok(Math.abs(mix.c1h - 1.05) < 1e-12);
  // 10분 셋 · 70분 하나 → 1h = (0.3+2)/4 = 0.575 < 1 · 5m 1.25 → 1h
  const mix2 = chooseTtl([10, 10, 10, 70], 0.1); assert.equal(mix2.ttl, '1h'); assert.ok(Math.abs(mix2.c1h - 0.575) < 1e-12);
  // 가운데 값이 55분 넘으면 1h 안 씀
  assert.notEqual(chooseTtl([56, 58, 59], 0.1).ttl, '1h');
  assert.equal(ACE_TTL.keep, 12);
});

test('💾 간격은 폰에 저장 · 실제 간격으로 1시간 캐시 표시 · 기록이 모자라면 예전 규칙', () => {
  let m = {}; const gapStore = { load: () => m, save: x => { m = JSON.parse(JSON.stringify(x)); } };
  const llm = new LLM({ model: 'claude-opus-5-5', gapStore });
  const s = fx[0].sys;
  assert.equal(llm.buildAce(s, 'u', 0).ttl, 'none', '처음은 표시 안 함 (예전 규칙)');
  assert.equal(llm.buildAce(s, 'u', 10 * 60e3).ttl, '1h', '55분 안 두 번째 → 예전 규칙 1시간');
  llm.buildAce(s, 'u', 20 * 60e3);
  const again = new LLM({ model: 'claude-opus-5-5', gapStore }).buildAce(s, 'u', 30 * 60e3);
  assert.equal(again.pick.n, 3); assert.equal(again.ttl, '1h'); assert.deepEqual(again.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.ok(Object.values(m)[0].length === 4 && !JSON.stringify(m).includes('판정'), '시각만 저장 (지시문 글은 안 저장)');
  const fast = new LLM({ model: 'claude-opus-5-5' }); for (const t of [0, 1, 2, 3]) fast.buildAce(s, 'u', t * 60e3);
  assert.deepEqual(fast.buildAce(s, 'u', 4 * 60e3).system[0].cache_control, { type: 'ephemeral' }, '자주 부르면 5분');
});

test('💾 실제 회의: 승우 결재만 aceCache 로 부름', async () => {
  const PK = { market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0, sim: null, book: null };
  const calls = [];
  const llm = { async ask(a) {
    calls.push(a); const { who } = a;
    const items = [{ market: PK.market, score: 2, view: '좋음', evidence: ['근거 1'] }];
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: who, json: null };
    else j = { ZEN: { verdict: 'BUY', conviction: 75, bull_best: '', bear_best: '', risk_codes: [], risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', wait_price: 0, summary: '' }, BLITZ: { stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }, ACE: { decision: 'BUY', confidence: 70, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '' } }[who] || { aggressive: '', neutral: '', conservative: '', premortem: '', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1, summary: '' };
    return { json: j, text: JSON.stringify(j) };
  } };
  const ctx = { cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, debateRounds: 1, debateNumeric: false }, snap: { picks: [PK], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65 };
  await runResearch(llm, ctx, { say() {}, busy() {}, note() {}, recall: () => [] });
  const ace = calls.filter(c => c.who === 'ACE');
  assert.ok(ace.length >= 1 && ace.every(c => c.aceCache === true));
  assert.ok(calls.filter(c => c.who !== 'ACE').every(c => !c.aceCache));
});

// 실제 runResearch 가 만든 승우 결재 요청 (숫자 토론 켬/끔 · 시장 자료·남은 시간 다름)
const PK0 = { market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0, sim: null, book: null };
async function realAce({ numeric, minutesLeft, price }) {
  const PK = { ...PK0, ticker: { ...PK0.ticker, price }, f: { ...PK0.f, price } };
  let ace = null;
  const llm = { async ask(a) {
    const { who } = a; if (who === 'ACE' && !ace) ace = a;
    const items = [{ market: PK.market, score: 2, view: '좋음', evidence: ['근거 1'] }];
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') j = { conclusion: who + ' 결론', text: '근거', claims: [] };
    else j = { ZEN: { verdict: 'BUY', conviction: 75, bull_best: '', bear_best: '', risk_codes: [], risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', wait_price: 0, summary: '' }, BLITZ: { stop_price: price * 0.99, target_price: price * 1.03, size_pct: 50, rationale: '', summary: '' }, ACE: { decision: 'BUY', confidence: 70, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '' } }[who] || { aggressive: '', neutral: '', conservative: '', premortem: '', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1, summary: '' };
    return { json: j, text: JSON.stringify(j) };
  } };
  const base = ctxOf(minutesLeft);
  const ctx = { ...base, cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, debateRounds: 1, debateNumeric: numeric }, snap: { picks: [PK], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    today: '2026-12-17', newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65 };
  await runResearch(llm, ctx, { say() {}, busy() {}, note() {}, recall: () => [] });
  assert.ok(ace?.aceCache, '승우 결재 요청');
  return ace;
}

test('💾 실제 승우 요청: 숫자 토론 켬/끔 · 시장 자료·남은 시간이 달라도 마지막 캐시 표시까지 글자 그대로 같음 · 순서 그대로', async () => {
  const reqs = [await realAce({ numeric: true, minutesLeft: 150, price: 1000 }), await realAce({ numeric: false, minutesLeft: 138, price: 1012 }), await realAce({ numeric: true, minutesLeft: 126, price: 990 })];
  assert.ok(reqs[0].system.includes(NUM_JUDGE.trim()) && !reqs[1].system.includes(NUM_JUDGE.trim()), '숫자 토론 켜짐/꺼짐이 실제로 다름');
  const llm = new LLM({ model: 'claude-opus-5-5' });
  for (const [i, r] of [...reqs, ...reqs].entries()) llm.buildAce(r.system, r.user, i * 10 * 60e3, 0.05);
  const built = reqs.map((r, i) => llm.buildAce(r.system, r.user, (60 + i * 10) * 60e3, 0.05));
  assert.ok(built.every(b => b.system[0].cache_control), '캐시 표시');
  assert.ok(built[0].system[0].text.length > 2000, `고정 지시문이 최소 캐시 길이를 넘음: ${built[0].system[0].text.length}자`);
  assert.equal(built[0].messages[0].content.filter(x => x.cache_control).length, 2, "user 캐시 표시 둘 (수칙 · 교훈)");
  assert.equal(prefix(built[0]), prefix(built[1])); assert.equal(prefix(built[1]), prefix(built[2]));
  assert.notEqual(fullText(built[0]), fullText(built[1]));
  for (const [i, r] of reqs.entries()) {
    const old = new LLM({ model: 'claude-opus-5-5' }).build(r.system, r.user, 0), nw = built[i];
    assert.deepEqual(sections(fullText(nw)), sections(fullText(old)), '내용 조각 그대로');
    // 순서: 지시문 줄은 모두 회의 자료(user) 앞 · 남은 시간 줄도 회의 자료 앞
    for (const b of [old, nw]) {
      const t = fullText(b), at = t.lastIndexOf(r.user);
      assert.ok(at > 0 && t.endsWith(r.user), '회의 자료는 맨 끝');
      const head = t.slice(0, at);
      assert.ok(head.includes('회사의 최종 판정') && head.includes('남은 시간은'), '지시문 · 남은 시간이 회의 자료 앞');
      if (i !== 1) assert.ok(head.includes(NUM_JUDGE.trim()), '숫자 토론 설명도 회의 자료 앞');
    }
  }
});
