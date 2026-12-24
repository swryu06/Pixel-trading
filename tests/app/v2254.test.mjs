// 💾 v225.4 강혁(BULL)·수빈(CHIEF) 캐시: 캐시 표시가 붙은 블록까지의 앞부분이 회의 자료·시각이 달라도 글자 하나까지 같아야 함
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const C = await import('../../app/js/chief.js');
const J = await import('../../app/js/journal.js');
const { LLM, splitSystem } = await import('../../app/js/llm.js');

const ctx = (min, o = {}) => ({ cfg: { ...DEFAULT_SETTINGS, style: 'scalp', schedule: { ...DEFAULT_SETTINGS.schedule, always: false }, ...o }, window: '21:00', minutesLeft: min, weights: {}, snap: { picks: [] } });
const shared = (p, at) => `[숫자표 읽는 법]\n대상: 에이 (KRW-AAA)\nprice: ${p}\n시각: ${at}`;
// 캐시 표시(cache_control)가 붙은 마지막 블록까지 (여기까지가 캐시로 읽히는 앞부분)
const prefix = sys => { const i = sys.map(b => !!b.cache_control).lastIndexOf(true); return i < 0 ? null : JSON.stringify(sys.slice(0, i + 1)); };
const firstCached = sys => { const i = sys.findIndex(b => b.cache_control); return i < 0 ? null : JSON.stringify(sys.slice(0, i + 1)); };
const build = (l, q, now) => l.build(q.system, q.user, now, q.shared || '', q.lead || '');

test('🐂 강혁 숫자 토론: 공통 규칙(1시간 캐시) → 회의 자료(5분 캐시) → 머리말 · 앞부분이 자료·시각이 달라도 같음', () => {
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' });
  const q1 = A.numDebateReq('BULL', ctx(150), shared(1000, '10:00'));
  const q2 = A.numDebateReq('BULL', ctx(97), shared(1234, '10:20'));
  const b1 = build(l, q1, 1000), b2 = build(l, q2, 20 * 60e3);
  assert.ok(b2.system[0].cache_control, '두 번째 회의: 공통 규칙에 캐시 표시');
  assert.deepEqual(b2.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.deepEqual(b2.system[1].cache_control, { type: 'ephemeral' }, '자료는 5분 캐시 (동헌이 읽음)');
  assert.equal(b2.system[2].cache_control, undefined);
  // 공통 규칙 블록(첫 캐시 표시까지)은 두 회의에서 글자 하나까지 같음 (남은 시간·자료·가격은 밖)
  assert.equal(JSON.stringify(b1.system[0].text), JSON.stringify(b2.system[0].text));
  assert.equal(firstCached(b2.system), JSON.stringify([{ type: 'text', text: b1.system[0].text, cache_control: { type: 'ephemeral', ttl: '1h' } }]));
  const b3 = build(l, A.numDebateReq('BULL', ctx(60), shared(999, '10:40')), 40 * 60e3);
  assert.equal(firstCached(b3.system), firstCached(b2.system), '세 번째 회의도 같은 앞부분 → 캐시 읽음');
  for (const s of ['1234', '10:20', '97분', '1000', '150분']) assert.ok(!b2.system[0].text.includes(s), s);
  assert.match(b2.messages[0].content, /남은 시간은 97분/, '남은 시간은 바뀌는 쪽(사용자 메시지)으로');
});

test('🐂🐻 강혁·동헌 공통 규칙은 같은 글 → 동헌은 강혁이 올린 공통 규칙+자료를 읽음 · 이름·역할은 자료 뒤', () => {
  const sh = shared(1000, '10:00');
  const qb = A.numDebateReq('BULL', ctx(150), sh), qr = A.numDebateReq('BEAR', ctx(150), sh);
  assert.equal(qb.lead, qr.lead);
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' });
  build(l, qb, 0); const bb = build(l, qb, 60e3), br = build(l, qr, 62e3);
  assert.equal(prefix(bb.system), prefix(br.system), '자료 블록까지 같음');
  assert.match(bb.system[2].text, /BULL/); assert.match(br.system[2].text, /BEAR/);
  assert.doesNotMatch(qb.lead, /강혁|동헌|BULL\(|BEAR\(/);
});

test('🐂 글 내용은 예전과 같음 (순서만): 머리말+본문 = preamble · 역할·규칙 그대로', () => {
  for (const c of [ctx(150), ctx(30, { schedule: { ...DEFAULT_SETTINGS.schedule, always: true } })]) {
    const { head, body } = A.preambleParts('BULL', c, { blind: true });
    assert.equal(head + '\n' + body, A.preamble('BULL', c, { blind: true }));
    const q = A.numDebateReq('BULL', c, 'x');
    assert.ok(q.lead.startsWith(body + '\n') && q.system.startsWith(head + '\n'));
    const role = q.system.slice(head.length + 1), rule = q.lead.slice(body.length + 1);
    assert.match(role, /지금 사야 한다/); assert.match(rule, /^상대 쪽 의견은 보지 않고/);
    // 예전 system = preamble + '\n' + 역할 + ' ' + 규칙 → 지금은 [본문 + 규칙] · [머리말 + 역할] 로 나눴을 뿐 같은 글
    assert.equal(A.preamble('BULL', c, { blind: true }) + '\n' + role + ' ' + rule, head + '\n' + body + '\n' + role + ' ' + rule);
  }
});

test('🧑‍💼 수빈 일일 보고: 고정 지시문만 system · 자료는 user → 보고 자료·시각이 달라도 캐시 앞부분 같음', () => {
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' });
  const q1 = C.chiefReq({ today: '2026-12-23', pnl: 1000, at: Date.now() }), q2 = C.chiefReq({ today: '2026-12-24', pnl: -5, at: Date.now() + 1 });
  assert.equal(q1.system, q2.system);
  build(l, q1, 0); const b2 = build(l, q2, 10 * 60e3);
  assert.ok(b2.system.at(-1).cache_control, '10분 뒤 다시 받기: 캐시 표시');
  assert.equal(prefix(b2.system), prefix(build(l, q1, 20 * 60e3).system));
  assert.match(b2.messages[0].content, /2026-12-24/); assert.ok(!JSON.stringify(b2.system).includes('2026-12-24'));
});

test('📅 캐시 % 계산: 읽기 ÷ (입력+읽기+저장) · 하루 며칠인지 셈 (하루 1~2번 직원은 ⚠ 대신 📅)', () => {
  mem.clear();
  J.addCache('2026-12-20', 'CHIEF', { input_tokens: 3000, cache_creation_input_tokens: 0 });
  J.addCache('2026-12-21', 'CHIEF', { input_tokens: 3000 });
  J.addCache('2026-12-21', 'BULL', { input_tokens: 100, cache_read_input_tokens: 600, cache_creation_input_tokens: 300 });
  const c = J.cacheByAgent('2026-12-18');
  assert.equal(c.CHIEF.pct, 0); assert.equal(c.CHIEF.days, 2); assert.equal(c.CHIEF.n, 2);
  assert.equal(c.BULL.pct, 60);
  const m = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /cacheLow = c => .*!cacheSparse\(c\)/);
});

test('🐂 예전 요청과 같은 내용: 예전 지시문의 글자 = 새 lead + system 글자 (이음새 빈칸만 다름) · 사용자 메시지는 글자 하나까지 같음', () => {
  for (const side of ['BULL', 'BEAR']) for (const c of [ctx(150), ctx(30, { schedule: { ...DEFAULT_SETTINGS.schedule, always: true } })]) {
    const sh = shared(1000, '10:00'), q = A.numDebateReq(side, c, sh);
    const { head } = A.preambleParts(side, c, { blind: true });
    const role = q.system.slice(head.length + 1), rule = q.lead.slice(q.lead.lastIndexOf('\n') + 1);
    const oldSys = A.preamble(side, c, { blind: true }) + '\n' + role + ' ' + rule; // 예전 numDebate system (preamble + 역할 + NUM_RULE)
    const norm = s => [...s.replace(/\s/g, '')].sort().join('');
    assert.equal(norm(q.lead + q.system), norm(oldSys), side);
    const oldB = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' }).build(oldSys, q.user, 0, sh);
    const newB = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' }).build(q.system, q.user, 0, sh, q.lead);
    assert.equal(newB.messages[0].content, oldB.messages[0].content, '사용자 메시지(바뀌는 부분 포함) 그대로');
    assert.equal(newB.system.map(b => b.text).join('').replace(/\s/g, '').length, oldB.system.map(b => b.text).join('').replace(/\s/g, '').length);
  }
});

test('🐂→🐻 실제 순서(처음 보는 회의 · 강혁 t, 동헌 t+2.5초): 자료 블록까지 앞부분 같음 · 캐시 표시 4개 이하', () => {
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' }), sh = shared(1000, '10:00');
  const bb = build(l, A.numDebateReq('BULL', ctx(150), sh), 5000), br = build(l, A.numDebateReq('BEAR', ctx(150), sh), 7500);
  const upToData = sys => JSON.stringify(sys.slice(0, 2).map(({ text }) => text));
  assert.equal(upToData(bb.system), upToData(br.system));
  assert.equal(bb.system[0].cache_control, undefined, '처음: 강혁은 아직 공통 규칙 캐시 표시 없음');
  assert.deepEqual(br.system[0].cache_control, { type: 'ephemeral', ttl: '1h' }, '동헌은 같은 공통 규칙을 방금 봤으니 1시간 캐시');
  for (const b of [bb, br]) assert.ok(b.system.filter(x => x.cache_control).length <= 4);
});

test('🩹 lead 만 있고 회의 자료가 없으면 lead 를 지시문에 합침 (빠뜨리지 않음)', () => {
  const l = new LLM({ apiKey: '', model: 'claude-sonnet-5-5' });
  const b = l.build('머리말 역할', '질문', 0, '', '공통 규칙');
  assert.equal(b.system.map(x => x.text).join('\n'), '공통 규칙\n머리말 역할');
  const b2 = l.build('', '질문', 0, '', '공통 규칙');
  assert.equal(b2.system[0].text, '공통 규칙');
});

test('📅 캐시 저장은 하는데 못 읽는 드문 직원은 📅 로 숨기지 않음 (저장 토큰 셈)', () => {
  mem.clear();
  J.addCache('2026-12-21', 'X', { input_tokens: 100, cache_creation_input_tokens: 2000 });
  J.addCache('2026-12-21', 'X', { input_tokens: 100 });
  const c = J.cacheByAgent('2026-12-18');
  assert.equal(c.X.wr, 2000); assert.equal(c.X.pct, 0);
  const m = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /cacheSparse = c => .*&& !c\.wr/);
});
