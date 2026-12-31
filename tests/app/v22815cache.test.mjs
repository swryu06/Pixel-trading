// 💾 v228.15 캐시 1·2·3: 모든 AI 직원이 실제 간격으로 캐시 시간 고르기 · 같은 회의 같은 모델 직원은 글자 하나까지 같은 앞부분 · 바뀌는 값은 캐시 표시 뒤
//  실제 runResearch → 실제 LLM.ask → 가짜 client 가 받은 요청 본문 (API 호출 없음)
//  글 내용 검사: 같은 요청 인자를 v228.12 의 LLM.build(아래 oldBuild 로 그대로 옮김)로 만든 글과 줄 묶음이 같아야 함 (순서·블록만 바뀜)
//   (지시문 글 자체가 다른 작업으로 바뀌어도 이 시험은 그대로 · 이번에 바꾼 agents.js 호출 자리는 따로 검사)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const at = f => new URL('../../app/js/' + f, import.meta.url).href;
const { DEFAULT_SETTINGS } = await import(at('store.js'));
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import(at('agents.js'));
const L = await import(at('llm.js'));
const { LLM } = L;

const blocks = b => [...(b.system || []), ...b.messages.flatMap(m => typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content)];
const marks = b => blocks(b).map((x, i) => x.cache_control ? i : -1).filter(i => i >= 0);
const ttlOf = x => x.cache_control ? x.cache_control.ttl || '5m' : null;
const upTo = (b, i) => JSON.stringify([b.model, b.output_config, b.thinking || null, blocks(b).slice(0, i + 1).map(x => x.text)]);
// 회의 자료(바뀌는 자료 · 5분) 블록: 나눠 쓰는 직원의 system 안 5분 표시 블록
const dataIdx = b => (b.system || []).findIndex(x => ttlOf(x) === '5m' && /^\n?(\[회의 자료\]\n)?대상: /.test(x.text));
// 글 내용 지문: 모든 블록 글을 줄로 나누고(숫자 토론 설명은 따로 한 조각) 정렬한 묶음 → 순서·블록 나눔과 상관없이 같은 글이면 같음
const segs = b => blocks(b).map(x => x.text).join('\n').split(A.NUM_JUDGE.trim()).join('\n§NUM_JUDGE§\n').split('\n').map(s => s.trim()).filter(Boolean).sort();
const sha = a => createHash('sha256').update(JSON.stringify(a)).digest('hex').slice(0, 16);
// v228.12 LLM.build 의 글 만들기 부분 그대로 (캐시 표시는 뺌 · 글 내용 비교용)
function oldBuild(system, user, shared = '', lead = '', fix = '') {
  if (fix && !(typeof shared === 'string' && shared.startsWith(fix) && shared.length > fix.length)) fix = '';
  if (lead && !shared) { system = system ? lead + '\n' + system : lead; lead = ''; }
  const { stat, moved } = L.splitSystem(system);
  const Ls = shared && lead ? L.splitSystem(lead) : { stat: '', moved: [] };
  const top = Ls.stat ? [{ type: 'text', text: Ls.stat }] : [];
  const fixed = fix ? [{ type: 'text', text: `[회의 자료]\n${fix}` }] : [];
  const head = shared ? [...fixed, { type: 'text', text: fix ? shared.slice(fix.length) : `[회의 자료]\n${shared}` }] : [];
  const body = stat ? [{ type: 'text', text: stat }] : [];
  moved.push(...Ls.moved);
  return { system: [...top, ...head, ...body], messages: [{ role: 'user', content: moved.length ? `[지금 상황]\n${moved.join('\n')}\n\n${user}` : user }] };
}

async function capture(gapMin = 20, n = 2, cfg = {}) {
  mem.clear();
  let NOW = Date.parse('2026-12-25T03:00:00Z'); const realNow = Date.now; Date.now = () => NOW;
  try {
    const store = {}, mk = k => ({ load: () => store[k] || {}, save: m => { store[k] = m; } });
    const llm = new LLM({ apiKey: '', model: DEFAULT_SETTINGS.model, agentModels: { ...DEFAULT_SETTINGS.agentModels }, seenStore: mk('seen'), gapStore: mk('gaps') });
    const bodies = []; let cur = null, meet = 0, cx = null;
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
      bodies.push({ meet, who: cur, body: JSON.parse(JSON.stringify(body)), o: cur0, ctx: cx });
      return { model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply(cur)) }], usage: { input_tokens: 10, output_tokens: 10 } };
    } } } };
    let cur0 = null;
    const ai = { caches: true, models: w => llm.modelFor(w), ask: o => { cur = o.who; cur0 = o; return llm.ask(o); } };
    const PK = p => ({ market: 'KRW-AAA', name: '에이', ticker: { price: p, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: p }, q: 0.5, sim: null, book: { spreadPct: 0.05 },
      sf: { price: p, ret5m: 0.4 + p / 1e4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, kimchi: 1.1 });
    const ctx = k => ({
      cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', relayUrl: '', relayIP: '', strongFast: false, ...cfg }, snap: { picks: [PK(1000 + k * 7)], market: { btcKimchi: 0.9 } }, day: { trades: 2, realized: 0 }, openCount: 0,
      window: '21:00', minutesLeft: 150 - k * 6, today: '2026-12-25', btc15: 0.1, needConf: 65, reMin: () => null,
      weights: { ACE: { n: 20, w: 1.1, rank: 2 }, BULL: { n: 20, w: 1 }, BEAR: { n: 20, w: 1 } },
      agentLessons: a => [{ date: '2026-12-20', market: 'KRW-BBB', outcome: '손실', text: `${a} 지난 교훈 문장 하나` }], agentRules: a => [{ text: `${a} 수칙`, label: 'x', check: 'y' }],
      talkLines: ['공유 기억 한 줄'],
      newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    });
    const io = { say() {}, busy() {}, note() {}, recall: () => [] };
    for (let k = 0; k < n; k++) { meet = k; cx = ctx(k); await A.runResearch(ai, cx, io); NOW += gapMin * 60e3; }
    return bodies;
  } finally { Date.now = realNow; }
}
const of = (B, who, k) => B.find(x => x.who === who && x.meet === k)?.body;
const CFGS = { def: {}, ai: { codeCrew: false, zenOff: false } };
{
  const B = { def: await capture(20, 3, CFGS.def), ai: await capture(20, 3, CFGS.ai) };
  const all = () => [...B.def, ...B.ai];

  test('📄 글 내용 그대로: 직원마다 요청 글(줄 묶음)이 예전 build 로 만든 글과 같음 (순서·블록 나눔만 바뀜)', () => {
    let n = 0;
    for (const x of all()) {
      const o = x.o, old = oldBuild(o.system, o.user, o.shared || '', o.lead || '', o.fix || '');
      assert.equal(sha(segs(x.body)), sha(segs(old)), `${x.who} ${x.meet}번째 회의 글 내용이 달라짐`); n++;
    }
    assert.ok(n >= 30, `요청 ${n}개 비교`);
  });

  test('📄 이번에 바꾼 호출 자리: 태오·서진 [본문 + 머리말 + 역할] = 예전 [머리말 + 본문 + 역할] 글 · 도현 숫자 토론 설명은 그대로 한 번', () => {
    for (const who of ['AGGR', 'NEUT']) {
      const x = B.ai.find(y => y.who === who && y.meet === 1), { head, body } = A.preambleParts(who, x.ctx);
      assert.equal(x.o.lead, body); assert.equal(x.o.fix, A.DATA_GUIDE); assert.ok(x.o.shared.startsWith(A.DATA_GUIDE + '\n'));
      assert.ok(x.o.system.startsWith(head + '\n리스크 팀의'), '머리말 + 역할');
      assert.equal(head + '\n' + x.o.lead + x.o.system.slice(head.length), A.preamble(who, x.ctx) + x.o.system.slice(head.length), '이어 붙이면 예전 지시문');
    }
    for (const x of all().filter(y => y.who === 'ZEN')) {
      const cnt = b => blocks(b).map(y => y.text).join('').split(A.NUM_JUDGE.trim()).length - 1, o = x.o;
      assert.equal(cnt(x.body), cnt(oldBuild(o.system, o.user)), '숫자 토론 설명 개수 그대로');
      assert.ok(cnt(x.body) <= 1);
      if (cnt(x.body)) assert.doesNotMatch(x.body.system.map(y => y.text).join(''), /🗣 숫자 토론: 강혁·동헌은/, '캐시되는 system 밖 (표시 뒤)');
    }
  });

  test('🤝 같은 회의 · 같은 모델: 강혁·동헌, 태오·서진은 회의 자료 표시까지 글자 하나까지 같음', () => {
    for (const [set, a, b] of [['def', 'BULL', 'BEAR'], ['ai', 'BULL', 'BEAR'], ['ai', 'AGGR', 'NEUT']]) for (const k of [0, 1, 2]) {
      const x = of(B[set], a, k), y = of(B[set], b, k);
      assert.ok(x && y, `${a}·${b} ${k}번째 회의`);
      assert.equal(x.model, y.model);
      const d = dataIdx(x);
      assert.ok(d > 0, `${a} 회의 자료 블록`); assert.equal(dataIdx(y), d);
      assert.equal(upTo(x, d), upTo(y, d), `${a}·${b} 앞부분 같음`);
      assert.notEqual(upTo(x, d + 1), upTo(y, d + 1), '그 뒤는 직원마다 다름 (역할)');
    }
  });

  test('🤝 태오·서진: 공통 규칙 + 자료 읽는 법이 회의 자료보다 앞 (예전엔 규칙이 자료 뒤라 캐시 못 함)', () => {
    const x = of(B.ai, 'AGGR', 2), d = dataIdx(x);
    assert.equal(d, 2, '규칙 · [회의 자료] 읽는 법 · 자료');
    assert.equal(x.system[1].text, `[회의 자료]\n${A.DATA_GUIDE}`);
    assert.equal(ttlOf(x.system[1]), '1h', '세 번째 회의: 55분 안에 본 앞부분 → 1시간');
    assert.match(x.system[0].text, /^우리 회사는 빗썸/);
    assert.match(x.system[3].text, /AGGR\(공격형/, '머리말 + 역할은 자료 뒤');
    assert.equal(upTo(of(B.ai, 'AGGR', 1), 1), upTo(x, 1), '회의가 달라도 규칙 앞부분은 같음');
    // 민호는 모델이 달라 나누지 않음 (예전 그대로 한 지시문)
    const c = of(B.ai, 'CONS', 2);
    if (c.model !== x.model) assert.equal(dataIdx(c), -1);
  });

  const VOL = /남은 시간은|KRW-AAA|오늘 날짜|2026-12-25|대상: 에이|"price"|1007|1014/;
  test('🧊 바뀌는 값은 캐시 표시 뒤: 회의 자료(5분) 말고는 표시 앞에 가격·남은 시간·날짜가 없고, 회의가 달라도 표시 앞부분이 같음', () => {
    let n = 0;
    for (const set of ['def', 'ai']) for (const x of B[set].filter(x => x.meet === 2)) {
      const b = x.body, d = dataIdx(b), prev = of(B[set], x.who, 1);
      for (const i of marks(b)) {
        if (i >= d && d >= 0) continue; // 회의 자료 블록 (5분 · 같은 회의 다른 직원이 읽음)
        const pre = blocks(b).slice(0, i + 1).map(y => y.text).join('');
        assert.doesNotMatch(pre, VOL, `${x.who} 표시 ${i} 앞에 바뀌는 값`);
        if (prev && marks(prev).includes(i)) { assert.equal(upTo(prev, i), upTo(b, i), `${x.who} 표시 ${i} 앞부분이 회의마다 같음`); n++; }
      }
    }
    assert.ok(n >= 15, `회의 사이 같은 앞부분 ${n}곳`);
  });

  test('🔖 표시 4개 이하 · 1시간 표시가 5분 표시보다 앞', () => {
    for (const x of all()) {
      const b = x.body, t = blocks(b).map(ttlOf).filter(Boolean);
      assert.ok(t.length <= 4, `${x.who} 표시 ${t.length}`);
      assert.equal(L.countMarks(b), t.length);
      const last1h = t.lastIndexOf('1h'), first5 = t.indexOf('5m');
      if (last1h >= 0 && first5 >= 0) assert.ok(last1h < first5, `${x.who} ${t.join(',')}`);
    }
  });

  test('⏱ 직원마다 실제 간격으로 캐시 시간: 3분 간격 → 5분 · 20분 → 1시간 · 90분 → 없음', async () => {
    const want = { 3: '5m', 20: '1h', 90: null };
    for (const [g, ttl] of Object.entries(want)) {
      const C = await capture(+g, 5, CFGS.ai);
      for (const who of ['TARO', 'VIBE', 'NOVA', 'ZEN', 'BLITZ', 'CONS', 'ACE']) {
        const b = of(C, who, 4); assert.ok(b, who);
        assert.equal(ttlOf(b.system[0]), ttl, `${who} ${g}분 간격`);
      }
      for (const who of ['BULL', 'BEAR', 'AGGR', 'NEUT']) {
        const b = of(C, who, 4), d = dataIdx(b);
        assert.equal(ttlOf(b.system[d - 1]), ttl, `${who} ${g}분 간격 공통 규칙 쪽`);
        assert.equal(ttlOf(b.system[d]), '5m', `${who} 회의 자료는 늘 5분`);
      }
    }
  });

  test('⏱ 간격 기록이 모자라면: 55분 안에 본 앞부분이면 1시간 · 처음이면 표시 없음 · 같은 회의 연달은 요청은 간격 한 번', () => {
    const l = new LLM({ model: 'claude-sonnet-5-6' }), s = '고정 지시문 '.repeat(50);
    assert.equal(l.buildAce(s, 'u', 0, 0.05, 'claude-sonnet-5-6').ttl, 'none');
    assert.equal(l.buildAce(s, 'u', 10 * 60e3, 0.05, 'claude-sonnet-5-6').ttl, '1h');
    l.buildAce(s, 'u', 10 * 60e3 + 2500, 0.05, 'claude-sonnet-5-6'); // 2.5초 뒤 (같은 회의) → 간격 기록 안 늘어남
    assert.deepEqual(l.callGaps('claude-sonnet-5-6:' + L.fingerprint(s), 10 * 60e3 + 5000, false), [10]);
    // 늦게 받는 요청(Batch)은 간격 기록에 안 넣음
    const l2 = new LLM({ model: 'claude-sonnet-5-6' });
    l2.build('x', 'u', 0, '', '', '', { model: 'claude-sonnet-5-6', noLog: true });
    assert.equal(l2.gaps?.size || 0, 0);
  });

  test('🪞 최근 본 앞부분은 모델마다 따로: 같은 지시문을 다른 모델(그림자·대신 모델)로 보내면 1시간 저장을 안 함', () => {
    const l = new LLM({ model: 'claude-sonnet-5-6' }), s = '같은 지시문 '.repeat(50);
    l.buildAce(s, 'u', 0, 0.1, 'claude-haiku-5-5');
    assert.equal(l.buildAce(s, 'u', 60e3, 0.05, 'claude-sonnet-5-6').ttl, 'none', '다른 모델은 차가움');
    assert.equal(l.buildAce(s, 'u', 2 * 60e3, 0.1, 'claude-haiku-5-5').ttl, '1h', '같은 모델은 예전처럼');
    const b = l.build('머리말', 'u', 0, 'G\n자료', '규칙', 'G', { model: 'claude-haiku-5-5' });
    assert.equal(b.system[1].cache_control, undefined);
    assert.deepEqual(l.build('머리말', 'u', 60e3, 'G\n자료2', '규칙', 'G', { model: 'claude-haiku-5-5' }).system[1].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.equal(l.build('머리말', 'u', 90e3, 'G\n자료3', '규칙', 'G', { model: 'claude-sonnet-5-6' }).system[1].cache_control, undefined);
  });

  test('🔖 표시 없는 user 블록은 글 하나로 · 4개 넘는 표시는 앞쪽부터 뺌', () => {
    assert.deepEqual(L.flatUser([{ role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }]), [{ role: 'user', content: 'ab' }]);
    const keep = [{ role: 'user', content: [{ type: 'text', text: 'a', cache_control: { type: 'ephemeral' } }] }];
    assert.deepEqual(L.flatUser(keep), keep);
    const cc = { type: 'ephemeral' }, sys = [1, 2, 3].map(i => ({ type: 'text', text: 's' + i, cache_control: { ...cc } }));
    const msgs = [{ role: 'user', content: [1, 2].map(i => ({ type: 'text', text: 'u' + i, cache_control: { ...cc } })) }];
    assert.equal(L.capMarks(sys, msgs), 4);
    assert.equal(sys[0].cache_control, undefined, '가장 앞 표시를 뺌');
    assert.equal(L.countMarks({ system: sys, messages: msgs }), 4);
  });

  test('💸 캐시로 아낀 값: 읽기는 (1 − 읽기 배율) · 저장은 5분 0.25배 · 1시간 1배 웃돈', () => {
    const u = { cache_read_input_tokens: 1e6, cache_creation: { ephemeral_5m_input_tokens: 1e6, ephemeral_1h_input_tokens: 0 } };
    assert.ok(Math.abs(L.cacheSaveUSD('claude-sonnet-5-6', u) - 2 * (0.95 - 0.25)) < 1e-9);
    assert.ok(Math.abs(L.cacheSaveUSD('claude-haiku-5-5', { cache_creation: { ephemeral_1h_input_tokens: 1e4 } }) + 0.1 / 100) < 1e-12, 'Haiku 1시간 저장 1만 토큰 = 웃돈 $0.001');
  });

  test('💸 ask 기록: 아낀 값·표시 수를 onCost 로 넘김 → 직원별 캐시 기록에 아낌(원) · 짧아서 캐시 안 됨 셈', async () => {
    const J = await import(at('journal.js'));
    let last;
    const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-6', onCost: (usd, tok, who) => { last = tok; J.addCache('2026-12-25', who, tok, usd * 1400, usd); } });
    let n = 0;
    l.client = { beta: { messages: { create: async b => ({ model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: [{ input_tokens: 2010, output_tokens: 1 }, { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 2000, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 2000 } }, { input_tokens: 10, output_tokens: 1, cache_read_input_tokens: 2000, cache_creation_input_tokens: 0 }][Math.min(2, n++)] }) } } };
    const sys = '긴 고정 지시문 '.repeat(200);
    await l.ask({ system: sys, user: 'u', who: 'TT' });
    assert.equal(last.marked, 0, '처음은 표시 없음');
    await l.ask({ system: sys, user: 'u', who: 'TT' });
    assert.equal(last.marked, 1); assert.equal(last.cache_creation_1h, 2000);
    await l.ask({ system: sys, user: 'u', who: 'TT' });
    const c = J.cacheByAgent('2026-12-25').TT;
    assert.ok(Math.abs(c.sv - (2000 * 0.95 - 2000) / 1e6 * 2 * 1400) < 1e-6, `아낌(원) = 읽기 아낌 − 1시간 웃돈 (${c.sv})`); assert.equal(c.mk, 2); assert.equal(c.mk0 || 0, 0);
  });
}
