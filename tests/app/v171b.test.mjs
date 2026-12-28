// 🗣 v171 매매 후 복기 대화 → 공유 기억
//  경우 찾기 · 틀린/맞은 직원 · 숫자 교훈 읽기(글은 버림) · 증명(20묶음 · 8일 · 날짜 t · 2번 연속) · 만료 · 40개 · 도현·승우만 · 한도 · 백업
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const T = await import('../../app/js/talk.js');
const A = await import('../../app/js/agents.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const H = 3600e3, DAY = 86400e3, T0 = Date.parse('2026-12-01T01:00:00Z');
const iso = ms => new Date(ms).toISOString();
const reset = () => mem.clear();
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };

// 손실 거래 + 그 회의 점수판 줄 + 도현·승우 판정
const team = (at, m, parts, rk = { r15: 1.6, buy: 74, pos: 88, rsi: 71 }) => ({ src: 'TEAM', at: iso(at), market: m, total: 2, need: 1.5, needBase: 1.5, verdict: 'BUY', parts, rk });
const vote = (src, at, m, verdict, conf = 72) => ({ src, at: iso(at), market: m, verdict, conf });
const lossCase = () => {
  const at = T0, tm = team(at, 'KRW-AAA', { TARO: 1, TC: 1, DIANA: -1, NOVA: 0, LEVI: 0.2, VIBE: -0.5, TAPE: 1.5, Q: 2 });
  const pl = [tm, vote('ZEN', at, 'KRW-AAA', 'BUY'), vote('ACE', at, 'KRW-AAA', 'BUY', 74)];
  const tr = { at: iso(at + 25 * 60e3), pid: 'p1', market: 'KRW-AAA', name: '에이', pct: -0.8, opened: iso(at + 60e3), holdMin: 24, mode: 'dry' };
  return { pl, tr, tm };
};

test('🗣 경우 찾기: 손실 거래(산 회의 점수판 줄) · 놓친 급등(회의가 거름 + 그때 샀다면 +) · 시작 전·한 것·수동·이익은 뺌', () => {
  const { pl, tr, tm } = lossCase(), now = T0 + 2 * H;
  const sl = [
    { m: 'KRW-BBB', t0: T0 + 10 * 60e3, t1: T0 + 14 * 60e3, c: 'm', n: 1.2 },
    { m: 'KRW-CCC', t0: T0, t1: T0 + 5 * 60e3, c: 'g', n: 2 }, // 문턱에서 막음 → 회의가 본 게 아님
    { m: 'KRW-DDD', t0: T0, t1: T0 + 6 * 60e3, c: 'm', n: -0.4 }, // 샀어도 손해 → 놓친 게 아님
  ];
  const pl2 = [...pl, team(T0 + 12 * 60e3, 'KRW-BBB', { TAPE: -1, TARO: 1.2 })];
  const trs = [tr, { ...tr, pid: 'p2', pct: 0.5 }, { ...tr, pid: 'p3', mode: 'hand' }, { ...tr, pid: 'p4', gone: true }];
  const cs = T.talkCases({ since: T0 - H, done: [] }, { tr: trs, sl, pl: pl2, now });
  assert.deepEqual(cs.map(c => c.key), ['S:KRW-BBB:' + (T0 + 14 * 60e3), 'L:p1']);
  assert.equal(cs[1].team, tm); assert.equal(cs[0].team.market, 'KRW-BBB'); assert.equal(cs[0].kind, 'surge'); assert.equal(cs[0].pct, 1.2);
  assert.equal(T.talkCases({ since: T0 + H, done: [] }, { tr: trs, sl, pl: pl2, now }).length, 0, '시작 전 경우는 안 함');
  assert.equal(T.talkCases({ since: 0, done: ['L:p1', 'S:KRW-BBB:' + (T0 + 14 * 60e3)] }, { tr: trs, sl, pl: pl2, now }).length, 0, '한 것은 다시 안 함');
  assert.equal(T.talkCases({ since: 0, done: [] }, { tr: trs, sl, pl: pl2, now: T0 + 30 * H }).length, 0, '24시간 지난 건 안 함');
});

test('🗣 틀린 직원 · 맞은 직원: 자기 기록 점수·판정으로만 (0점 = 모름 · 후보 품질 Q 안 셈 · 틀린 직원 최대 3명)', () => {
  const { pl, tr } = lossCase();
  const c = T.talkCases({ since: 0, done: [] }, { tr: [tr], sl: [], pl, now: T0 + H })[0];
  const w = T.judgeStaff(c, pl);
  assert.deepEqual(w.wrong.map(x => x.k), ['TAPE', 'TARO', 'TC']); // 1.5 · 1 · 1 (도현·승우도 틀렸지만 3명까지)
  assert.equal(w.right.k, 'DIANA'); // −1 이 가장 확실히 맞음 (영민 −0.5 보다)
  assert.ok(!w.wrong.some(x => x.k === 'Q' || x.k === 'NOVA'));
  // 놓친 급등: 0 아래가 틀림 · +0.5↑ 중 가장 높은 직원이 맞음 · 도현 관망도 틀림
  const tm = team(T0, 'KRW-BBB', { TAPE: -1, TARO: 1.2, DIANA: 1.8, LEVI: 0 });
  const pl2 = [tm, vote('ZEN', T0, 'KRW-BBB', 'HOLD')];
  const w2 = T.judgeStaff({ kind: 'surge', team: tm }, pl2);
  assert.deepEqual(w2.wrong.map(x => x.k).sort(), ['TAPE', 'ZEN']); assert.equal(w2.right.k, 'DIANA');
  // 맞은 직원이 없으면 대화 안 함 (AI 0원)
  assert.equal(T.judgeStaff({ kind: 'loss', team: team(T0, 'X', { TAPE: 1 }) }, []).right, null);
});

test('🗣 숫자 교훈 읽기: "키 >= X & 키2 <= Y => worse|better" 만 · 글·모르는 키·기록만 숫자·조건 3개·같은 키 두 번은 버림', () => {
  const ok = T.parseRule('sc_TAPE >= 1 & r15 >= 1.2 => worse');
  assert.ok(ok.ok); assert.deepEqual(ok.rule, { metric: 'sc_TAPE', op: '>=', thr: 1, and: { metric: 'r15', op: '>=', thr: 1.2 }, effect: 'worse' });
  assert.ok(T.parseRule('sc_TAPE ≥ 1 그리고 r15 ≥ 1.2 → worse').ok, '≥ · 그리고 · → 도 받음');
  assert.ok(T.parseRule('rsi <= 40 => better').ok);
  for (const bad of ['하준 매수세가 높으면 추격 위험', 'sc_TAPE >= 1 => worse 추격 위험', 'foo >= 1 => worse', 'mfi >= 60 => worse', 'r15 >= 1 & r5 >= 1 & rsi >= 70 => worse', 'r15 >= 1 & r15 <= 3 => worse', 'r15 > 1 => worse', 'r15 >= 1 => 위험', '', null])
    assert.equal(T.parseRule(bad).ok, false, String(bad));
  assert.ok(!T.LESSON_KEYS.includes('mfi') && T.LESSON_KEYS.includes('sc_TAPE') && T.LESSON_KEYS.includes('buy'), '토론 숫자 + 직원 점수만 (기록만 숫자 뺌)');
  // 이번 경우에 맞아야 함 · 방향도 맞아야 함
  const tb = { r15: 1.6, sc_TAPE: 1.5 };
  assert.ok(T.checkRule(ok.rule, { kind: 'loss' }, tb).ok);
  assert.equal(T.checkRule(ok.rule, { kind: 'surge' }, tb).ok, false);
  assert.equal(T.checkRule(T.parseRule('r15 >= 3 => worse').rule, { kind: 'loss' }, tb).ok, false);
  assert.equal(T.checkRule(T.parseRule('buy >= 60 => worse').rule, { kind: 'loss' }, tb).ok, false, '이번 숫자에 값이 없으면 버림');
});

// 점수판 줄 만들기: 조건(rsi ≥ 70)에 맞으면 결과가 eff 만큼 다름
function rows(n, { days = 10, eff = -0.6, seed = 1, perDay = null } = {}) {
  const r = prng(seed), out = [], pd = perDay || Math.ceil(n / days);
  for (let i = 0; i < n; i++) {
    const at = T0 + Math.floor(i / pd) * DAY + (i % pd) * Math.floor(1380 / pd) * 60e3, hot = r() < 0.4, rsi = hot ? 72 + r() * 8 : 45 + r() * 20;
    out.push({ src: 'TEAM', at: iso(at), market: 'KRW-C' + (i % 7), xr: +(0.1 + (hot ? eff : 0) + gauss(r) * 0.5).toFixed(3), total: 1, needBase: 1, parts: { TAPE: 1 }, rk: { rsi: +rsi.toFixed(1) } });
  }
  return out;
}
const RSI = T.parseRule('rsi >= 70 => worse').rule;

test('🗣 증명: 맞은 묶음 20↑ · 안 맞은 묶음 20↑ · 8일↑ · 방향 같음 · 날짜 t ≥ 기준 (같은 코인 60분 묶음)', () => {
  const pf = T.proveRule(RSI, T.talkPoints(rows(200)));
  assert.ok(pf.ok, JSON.stringify(pf)); assert.ok(pf.n >= 20 && pf.days >= 8 && pf.diff < 0 && pf.t <= -pf.crit && pf.crit >= 2);
  assert.equal(T.proveRule({ ...RSI, effect: 'better' }, T.talkPoints(rows(200))).ok, false, '방향 반대면 증명 아님');
  const no = T.proveRule(RSI, T.talkPoints(rows(200, { eff: 0, seed: 3 })));
  assert.equal(no.ok, false, '차이 없으면 증명 아님');
  const few = T.proveRule(RSI, T.talkPoints(rows(200, { days: 3, perDay: 70 })));
  assert.equal(few.ok, false); assert.match(few.why, /날짜|묶음/);
  // 무작위 세계(차이 없음) 100번: 우연히 증명되는 비율이 작음 (한쪽 t ≥ 2 ≈ 2.5%)
  let hit = 0; for (let s = 10; s < 110; s++) if (T.proveRule(RSI, T.talkPoints(rows(160, { eff: 0, seed: s }))).ok) hit++;
  assert.ok(hit <= 8, `우연 증명 ${hit}/100`);
});

test('🗣 그림자 → 증명 → 만료 (만료는 다시 안 셈) · 같은 교훈은 하나 · 40개까지 (만료·그림자부터 뺌)', () => {
  const c = { kind: 'loss', name: '에이', pct: -0.8 }, crew = { wrong: [{ k: 'TAPE' }], right: { k: 'DIANA' } };
  let { ls, l } = T.addLesson([], RSI, c, crew, T0);
  assert.equal(l.st, 'shadow');
  const d = T.addLesson(ls, { ...RSI }, c, crew, T0 + 1); assert.ok(d.dup); assert.equal(d.l.seen, 2); assert.equal(d.ls.length, 1);
  let ch = T.recheckLessons(ls, T.talkPoints(rows(200)), T0 + 20 * DAY);
  assert.equal(ls[0].st, 'shadow', '첫 확인은 1/2'); assert.equal(ch.length, 0);
  ch = T.recheckLessons(ls, T.talkPoints(rows(220, { days: 11 })), T0 + 20 * DAY + 60e3); // 새 날짜 자료로 두 번째
  assert.equal(ls[0].st, 'proven'); assert.equal(ch[0][0], 'up'); assert.ok(ls[0].pf.n >= 20);
  ch = T.recheckLessons(ls, T.talkPoints(rows(200, { eff: 0.4, seed: 5 })), T0 + 21 * DAY);
  assert.equal(ls[0].st, 'expired'); assert.equal(ch[0][0], 'exp'); assert.ok(ls[0].why);
  assert.equal(T.recheckLessons(ls, T.talkPoints(rows(200)), T0 + 22 * DAY).length, 0, '만료는 다시 안 살아남');
  // 40개 상한
  const many = Array.from({ length: 45 }, (_, i) => ({ id: 'x' + i, at: T0 + i, st: i < 3 ? 'proven' : i < 8 ? 'expired' : 'shadow', rule: { ...RSI, thr: 50 + i } }));
  const kept = T.capLessons(many);
  assert.equal(kept.length, 40); assert.equal(kept.filter(x => x.st === 'expired').length, 0); assert.equal(kept.filter(x => x.st === 'proven').length, 3);
});

test('🗣 증명된 교훈만 도현·승우 지시문에 (최대 3줄) · 강혁·동헌·다른 직원은 절대 안 봄 · ⚙ 0이면 안 씀', () => {
  reset();
  const pf = { n: 30, nOut: 60, days: 7, diff: -0.5, t: -2.6, nA: 4 };
  const ls = [
    ...[1, 2, 3, 4].map(i => ({ id: 'p' + i, at: T0, st: 'proven', rule: { ...RSI, thr: 70 + i }, pf: { ...pf, t: -2 - i / 10 } })),
    { id: 's', at: T0, st: 'shadow', rule: { metric: 'r15', op: '>=', thr: 1, effect: 'worse' }, pf },
    { id: 'e', at: T0, st: 'expired', rule: { metric: 'buy', op: '>=', thr: 70, effect: 'worse' }, pf },
  ];
  S.save(T.TALK_KEY, { since: 0, lessons: ls, done: [], log: [] });
  const lines = T.talkLines({});
  assert.equal(lines.length, 3); assert.ok(lines.every(x => /^🗣 공유 기억\(증명\): 5분봉 RSI 7\d/.test(x))); assert.match(lines[0], /RSI 74 이상/); // |t| 큰 순
  assert.ok(!lines.some(x => /15분|체결/.test(x)), '그림자·만료는 안 씀');
  assert.deepEqual(T.talkLines({ reviewTalkCap: 0 }), []);
  const cfg = { ...S.DEFAULT_SETTINGS, schedule: { ...S.DEFAULT_SETTINGS.schedule } };
  const ctx = { cfg, window: '23:00', minutesLeft: 100, talkLines: lines };
  for (const who of ['ZEN', 'ACE']) assert.match(A.preamble(who, ctx), /🗣 공유 기억\(증명\)/, who);
  for (const who of ['BULL', 'BEAR', 'TARO', 'BLITZ', 'AGGR', 'WATCH', 'NOVA']) assert.doesNotMatch(A.preamble(who, ctx), /공유 기억/, who);
  assert.doesNotMatch(A.preamble('BULL', ctx, { blind: true }), /공유 기억/);
  assert.doesNotMatch(A.preamble('ZEN', ctx, { blind: true }), /공유 기억/);
  assert.doesNotMatch(A.preamble('ZEN', { ...ctx, talkLines: [] }), /공유 기억/);
});

// 가짜 AI: 부른 요청을 남김
const fakeLLM = (json, usd = 0.0004) => { const calls = []; return { calls, ready: true, ask: async o => { calls.push(o); return { json, usd }; } }; };

test('🗣 대화 한 번: AI 1번 (가장 싼 모델 · 생각 끔) · 코드 직원은 자기 숫자로만 · 숫자 교훈은 그림자로 · 글 교훈은 버림', async () => {
  const { pl, tr } = lossCase();
  const c = T.talkCases({ since: 0, done: [] }, { tr: [tr], sl: [], pl, now: T0 + H })[0];
  const llm = fakeLLM({ lines: [{ agent: 'TARO', text: '15분에 이미 1.6% 오른 걸 놓쳤어요.' }, { agent: 'TAPE', text: 'AI가 하준 대신 쓴 말' }], rule: 'sc_TAPE >= 1 & r15 >= 1.2 => worse' });
  const r = await T.runTalk(llm, c, { pl, ls: [], usdKrw: 1400, now: T0 + H });
  assert.equal(llm.calls.length, 1);
  const q = llm.calls[0];
  assert.equal(q.model, T.cheapModel()); assert.equal(T.cheapModel(), 'claude-haiku-5-5'); assert.equal(q.noThink, true); assert.equal(q.who, T.TALK_WHO);
  assert.doesNotMatch(q.system, /픽셀 트레이딩 펌/); assert.deepEqual(q.schema.properties.lines.items.properties.agent.enum, ['TARO']); // 코드 직원(하준·민재 코드·재윤)은 AI 말 칸이 없음
  assert.doesNotMatch(q.user, /mfi|vpUp/, '기록만 숫자는 안 보여 줌');
  const said = Object.fromEntries(r.lines.map(([k, t]) => [k + (/🔢/.test(t) ? '_C' : ''), t]));
  assert.match(said.TAPE, /^제 점수: \+1\.5 \(제 숫자: 3분 체결 중 시장가 매수 74%\)/); assert.match(said.TAPE, /틀렸어요/);
  assert.doesNotMatch(said.TAPE, /AI가/); assert.match(said.TARO_C, /🔢 코드 제 점수: \+1/); assert.equal(said.TARO, '15분에 이미 1.6% 오른 걸 놓쳤어요.');
  assert.match(said.DIANA, /맞았어요/);
  assert.equal(r.res.kind, 'add'); assert.equal(r.res.l.st, 'shadow'); assert.equal(r.ls.length, 1); assert.ok(Math.abs(r.krw - 0.56) < 1e-9);
  const bad = await T.runTalk(fakeLLM({ lines: [], rule: '하준 매수세가 높으면 추격 위험' }), c, { pl, ls: [], now: T0 + H });
  assert.equal(bad.res.kind, 'reject'); assert.equal(bad.ls.length, 0);
  const wrongDir = await T.runTalk(fakeLLM({ lines: [], rule: 'rsi >= 70 => better' }), c, { pl, ls: [], now: T0 + H });
  assert.equal(wrongDir.res.kind, 'reject');
});

// 가짜 엔진 (talkMaybe)
function eng(llm, cfg = {}) {
  const said = [], logs = [];
  return Object.assign(Object.create(T.methods), { said, logs, talkGap: 0, cfg: { aiDailyBudgetKRW: 30000, usdKrw: 1400, ...cfg }, st: { day: { aiKRW: 0 } }, llm, ui: { say: (k, t) => said.push([k, t]) }, log: m => logs.push(m), ph: () => ({ kst: { date: '2026-12-01' } }) });
}
const seed = (pl, tr) => { reset(); S.save('preds', pl); S.save('journal', tr); S.save(T.TALK_KEY, { since: T0 - H, lessons: [], done: [], log: [], chk: Date.now() }); };

test('🗣 엔진: 손실 거래 → 사무실 말풍선 (틀린 직원 → 맞은 직원 → 수빈 정리) · 같은 경우 다시 안 함 · 비용 셈', async () => {
  const { pl, tr } = lossCase(); seed(pl, [{ ...tr, at: iso(Date.now() - 60e3) }]);
  const e = eng(fakeLLM({ lines: [], rule: 'r15 >= 1.2 => worse' }));
  const r = await e.talkMaybe();
  assert.equal(r.res.kind, 'add');
  assert.deepEqual(e.said.map(x => x[0]), ['CHIEF', 'TAPE', 'TARO', 'TARO', 'DIANA', 'CHIEF']);
  assert.match(e.said.at(-1)[1], /그림자/);
  const st = T.talkState(); assert.equal(st.n, 1); assert.ok(st.krw > 0); assert.equal(st.lessons.length, 1); assert.equal(st.log[0].lines.length, 4);
  assert.equal(await e.talkMaybe(), null, '같은 거래는 한 번만');
  assert.equal(e.llm.calls.length, 1);
  assert.ok(B.makeBackup(globalThis.localStorage).data.talkMem, '공유 기억은 백업에 들어감');
});

test('🗣 한도: ⚙ 원 한도 · 하루 6번 · 회사 하루 AI 예산 · ⚙ 0 = 끔 → AI 안 부르고 건너뜀 (기록만)', async () => {
  const { pl, tr } = lossCase();
  for (const [cfg, st, aiKRW, why] of [[{ reviewTalkCap: 300 }, { day: '2026-12-01', n: 1, krw: 300 }, 0, /한도 300원/], [{}, { day: '2026-12-01', n: 6, krw: 3 }, 0, /6번/], [{}, {}, 30000, /예산/]]) {
    seed(pl, [{ ...tr, at: iso(Date.now() - 60e3) }]);
    S.save(T.TALK_KEY, { ...T.talkState(), ...st });
    const e = eng(fakeLLM({ lines: [], rule: 'r15 >= 1 => worse' }), cfg); e.st.day.aiKRW = aiKRW;
    assert.equal(await e.talkMaybe(), null);
    assert.equal(e.llm.calls.length, 0); assert.equal(e.said.length, 0); assert.match(e.logs.join('\n'), why);
    assert.equal(T.talkState().log[0].res.kind, 'skip');
  }
  // ⚙ 0 = 끔: AI 안 부르고 경우도 안 씀 (다시 켜면 그 경우로 대화)
  seed(pl, [{ ...tr, at: iso(Date.now() - 60e3) }]);
  const off = eng(fakeLLM({ lines: [], rule: 'r15 >= 1 => worse' }), { reviewTalkCap: 0 });
  assert.equal(await off.talkMaybe(), null); assert.equal(off.llm.calls.length, 0); assert.equal(off.said.length, 0);
  assert.deepEqual(T.talkState().done, [], '끈 동안 경우를 안 씀'); assert.deepEqual(T.talkState().log, []);
  // 새 날이면 다시 됨
  seed(pl, [{ ...tr, at: iso(Date.now() - 60e3) }]); S.save(T.TALK_KEY, { ...T.talkState(), day: '2026-11-30', n: 6, krw: 300 });
  const e = eng(fakeLLM({ lines: [], rule: 'r15 >= 1 => worse' })); await e.talkMaybe();
  assert.equal(e.llm.calls.length, 1); assert.equal(T.talkState().n, 1);
  // 대화 안 하는 경우: 회의 기록 없음 · 맞은 직원 없음 → AI 0원
  seed([], [{ ...tr, at: iso(Date.now() - 60e3) }]); const e2 = eng(fakeLLM({})); await e2.talkMaybe(); assert.equal(e2.llm.calls.length, 0);
});

test('🗣 엔진: 30분마다 다시 증명 → 도현이 증명·만료를 알림 · 카드에 상태와 증명 숫자', async () => {
  reset(); S.save('preds', rows(200));
  S.save(T.TALK_KEY, { since: Date.now(), lessons: [{ id: 'a', at: T0, st: 'shadow', rule: RSI, src: 'loss', name: '<b>에이</b>', wrong: ['TAPE'], right: 'DIANA' }], done: [], log: [], chk: 0 });
  const e = eng(fakeLLM({}));
  await e.talkMaybe();
  assert.equal(T.talkState().lessons[0].st, 'shadow', '첫 확인은 1/2'); assert.equal(e.said.length, 0);
  S.save('preds', rows(220, { days: 11 })); S.save(T.TALK_KEY, { ...T.talkState(), chk: 0 }); // 새 날짜 자료 · 30분 지남
  await e.talkMaybe();
  assert.equal(T.talkState().lessons[0].st, 'proven'); assert.match(e.said[0][1], /공유 기억 증명/); assert.equal(e.said[0][0], 'ZEN');
  const html = T.talkCard({}, T.talkState(), Date.now());
  assert.match(html, /증명/); assert.match(html, /\d+묶음/); assert.match(html, /&lt;b&gt;에이/); assert.doesNotMatch(html, /<b>에이/);
  await e.talkMaybe(); assert.equal(e.said.length, 1, '30분 안엔 다시 안 셈');
});

test('🗣 화면·설정·버전: 기록 탭 카드 · ⚙ 한도 칸(기본 300원) · 비용표 이름 · 서비스 워커 pt-v198 · talk.js 포함', () => {
  assert.equal(S.DEFAULT_SETTINGS.reviewTalkCap, 300);
  const html = read('index.html'); assert.match(html, /id="talkcard"/); assert.match(html, /name="reviewTalkCap"/);
  const main = read('js/main.js'); assert.match(main, /'reviewTalkCap'/); assert.match(main, /renderTalk\(\)/); assert.match(main, /TALK_WHO \? '🗣 복기 대화'/);
  const sw = read('sw.js'); assert.match(sw, /^const V = 'pt-v228.149';$/m); assert.match(sw, /'js\/talk\.js'/);
  assert.match(read('js/engine.js'), /talkMethods/); assert.match(read('README.md'), /## 🗣 v171 매매 후 복기 대화/);
});
