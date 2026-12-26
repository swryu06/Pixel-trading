// 🧑‍💼 AI 실장 수빈: 하루 한 번 · 키/예산/⚙ 없으면 안 부름 · JSON 정리 · 비용은 수빈 이름으로 · 회의·투표·채점엔 안 들어감
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/chief.js');
const { NAMES, rosterKo } = await import('../../app/js/names.js');
const { RULE_AGENTS, REVIEW_MODEL } = await import('../../app/js/review.js');
const J = await import('../../app/js/journal.js');
const { SECRET_KEYS, makeBackup } = await import('../../app/js/backup.js');
const { registerSecrets } = await import('../../app/js/redact.js');

const DAY = '2026-12-20';
const good = { lines: ['한 줄', '두 줄', '세 줄', '네 줄'], good: [{ who: 'NOVA', why: '기사 20건' }], weak: [{ who: 'NOBODY', why: 'x' }], changed: ['🚧 문턱 켬'], alerts: [], proposals: [{ who: 'SIM', what: '표본 더', why: '부족', evidence: 'n 3' }] };
function fakeEngine(o = {}) {
  const said = [], asks = [];
  const e = {
    cfg: { ...S.DEFAULT_SETTINGS, claudeKey: 'sk-x', aiDailyBudgetKRW: 10000, usdKrw: 1400, mode: 'dry', ...o.cfg },
    st: { day: { aiKRW: 0 }, credit: false, ...o.st },
    llm: { ready: o.ready ?? true, ask: async q => { asks.push(q); if (o.fail) throw new Error('망가짐'); return { json: o.json ?? good, usd: 0.01 }; } },
    ui: { say: (w, t) => said.push([w, t]), busy: () => {} },
    ph: () => ({ phase: o.phase || 'trade', kst: { date: DAY } }),
    wideNow: null,
  };
  Object.assign(e, C.methods);
  return { e, said, asks };
}
const fresh = () => { mem.clear(); };

test('🧑‍💼 근무 시간 첫 틱에 하루 한 번만 (같은 날 두 번째는 안 부름) · 수빈이 첫 줄을 말함', async () => {
  fresh();
  const { e, said, asks } = fakeEngine();
  const r = await e.chiefMaybe(e.ph());
  assert.ok(r.rep, JSON.stringify(r));
  assert.equal(asks.length, 1);
  assert.equal(asks[0].who, 'CHIEF');
  assert.equal(asks[0].model, REVIEW_MODEL, 'Sonnet (복기와 같은 모델)');
  assert.equal(asks[0].effort, 'low');
  assert.ok(asks[0].maxTokens <= 3000);
  assert.deepEqual(said[0], ['CHIEF', '🧑‍💼 한 줄']);
  const again = await e.chiefMaybe(e.ph());
  assert.equal(again.skip, '오늘 보고 끝');
  assert.equal(asks.length, 1);
  assert.equal(C.chiefLog().length, 1);
  assert.equal(C.chiefLog()[0].date, DAY);
  assert.equal(C.chiefLog()[0].krw, 14);
});

test('🧑‍💼 안 부르는 경우: 근무 시간 아님 · 키 없음 · 예산 다 씀 · 충전금 부족 · ⚙ 끔 · 쓰는 중', async () => {
  fresh();
  for (const [o, why] of [[{ phase: 'off' }, '근무 시간 아님'], [{ cfg: { claudeKey: '' } }, 'Claude 키 없음'], [{ ready: false }, 'Claude 키 없음'], [{ st: { day: { aiKRW: 10000 } } }, '오늘 AI 예산 다 씀'], [{ st: { credit: true, day: { aiKRW: 0 } } }, 'API 충전금 부족'], [{ cfg: { chiefReport: false } }, '⚙에서 꺼짐']]) {
    const { e, asks } = fakeEngine(o);
    const r = await e.chiefMaybe(e.ph());
    assert.equal(r.skip, why, JSON.stringify(o));
    assert.equal(asks.length, 0);
  }
  const { e, asks } = fakeEngine(); e.chiefBusy = true;
  assert.equal((await e.chiefMaybe(e.ph())).skip, '보고 쓰는 중');
  assert.equal(asks.length, 0);
});

test('🧑‍💼 실패하면 30분 뒤 · 하루 2번까지만 다시 · 오류는 밖으로 안 던짐', async () => {
  fresh();
  const { e, asks } = fakeEngine({ fail: true });
  const t0 = Date.parse(DAY + 'T03:00:00Z');
  const r1 = await e.chiefMaybe(e.ph(), { now: t0 });
  assert.match(r1.error, /망가짐/);
  assert.equal((await e.chiefMaybe(e.ph(), { now: t0 + 5 * 60e3 })).skip, '조금 뒤 다시');
  await e.chiefMaybe(e.ph(), { now: t0 + 31 * 60e3 });
  assert.equal(asks.length, 2);
  assert.equal((await e.chiefMaybe(e.ph(), { now: t0 + 90 * 60e3 })).skip, '조금 뒤 다시');
  assert.equal(asks.length, 2);
  assert.equal(C.chiefLog().length, 0);
});

test('🧑‍💼 지금 보고 받기: 오늘 이미 받아도 되지만 10분에 한 번 · ⚙ 꺼져도 됨 · 예산·키는 똑같이 확인', async () => {
  fresh();
  const { e, asks } = fakeEngine({ cfg: { chiefReport: false } });
  const t0 = Date.parse(DAY + 'T03:00:00Z');
  assert.ok((await e.chiefMaybe(e.ph(), { force: true, now: t0 })).rep);
  assert.equal((await e.chiefMaybe(e.ph(), { force: true, now: t0 + 5 * 60e3 })).skip, '10분에 한 번만');
  assert.ok((await e.chiefMaybe(e.ph(), { force: true, now: t0 + 11 * 60e3 })).rep);
  assert.equal(asks.length, 2);
  assert.equal(C.chiefLog()[0].ask, 1);
  const b = fakeEngine({ st: { day: { aiKRW: 99999 } } });
  assert.equal((await b.e.chiefMaybe(b.e.ph(), { force: true, now: t0 + 60 * 60e3 })).skip, '오늘 AI 예산 다 씀');
});

test('🧹 JSON 정리: 모르는 직원 빼기 · 길이 자르기 · 태그 지우기 · 이상한 값도 빈 보고', () => {
  const c = C.cleanChief({ ...good, lines: ['<b>굵게</b> 줄', 'x'.repeat(500), 3, null, '넷'], good: [{ who: '기찬', why: '<script>alert(1)</script>좋음' }, { who: 'GUARD', why: '리스크팀' }, { who: 'SIM', why: '' }], proposals: Array.from({ length: 6 }, (_, i) => ({ who: 'TARO', what: '제안' + i, why: 'w', evidence: 'e' })) });
  assert.equal(c.lines.length, 3);
  assert.equal(c.lines[0], '굵게 줄');
  assert.ok(c.lines[1].length <= C.CHIEF.len);
  assert.deepEqual(c.good, [{ who: 'NOVA', why: 'alert(1)좋음' }]);
  assert.equal(c.weak.length, 0, '없는 직원(NOBODY) 뺌');
  assert.equal(c.proposals.length, 3, '제안서 최대 3개');
  for (const bad of [null, 'x', [], { lines: 'x', good: {}, proposals: [null, 1] }]) assert.deepEqual(C.cleanChief(bad), { lines: [], good: [], weak: [], changed: [], alerts: [], proposals: [] });
});

test('🔐 보고에 키가 섞여도 가림 · 백업엔 실장 보고가 들어가고 키는 안 들어감', async () => {
  fresh();
  registerSecrets(['sk-ant-secretkey-123456']);
  const c = C.cleanChief({ lines: ['키는 sk-ant-secretkey-123456 입니다'] });
  assert.doesNotMatch(c.lines[0], /secretkey/);
  const { e } = fakeEngine();
  await e.chiefMaybe(e.ph());
  S.saveSettings({ ...S.settings(), claudeKey: 'sk-ant-secretkey-123456' });
  const b = makeBackup();
  assert.ok(b.data.chiefLog, '백업에 실장 보고');
  assert.doesNotMatch(JSON.stringify(b), /secretkey/);
  assert.ok(SECRET_KEYS.includes('claudeKey'));
  assert.ok(S.SHRINK.includes('chiefLog'), '저장 공간이 꽉 차면 줄이는 목록');
});

test('🧑‍💼 보고는 14일치만 · 자료는 숫자 (빈 설치에서도 안 깨짐)', async () => {
  fresh();
  for (let i = 0; i < 20; i++) C.saveChief({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, lines: ['a'] });
  assert.equal(C.chiefLog().length, 14);
  fresh();
  const { e } = fakeEngine();
  const d = C.chiefData(e);
  assert.equal(d.date, DAY);
  assert.equal(d.staff.length, 19); // 🔍 v168 감사관 다인 · 🎯 v212 유진
  assert.ok(d.staff.some(x => x.key === 'INSP' && x.name === '다인'), '수빈 보고 자료에 다인'); assert.match(C.chiefReq(d).system, /INSP 다인/);
  assert.ok(Array.isArray(d.kit) && d.kit.length >= 10);
  assert.doesNotMatch(JSON.stringify(d), /undefined|NaN|못 읽음/);
  const req = C.chiefReq(d);
  assert.match(req.system, /'픽셀 트레이딩 펌'의 CHIEF/);
  assert.match(req.system, /지어내지 마세요/);
  assert.match(req.system, /표본 부족/);
  assert.ok(req.schema.required.includes('proposals'));
  assert.ok(JSON.stringify(d).length < 20000, '자료는 짧게');
});

test('🚫 실장은 회의·투표·채점·수칙·기준 조정에 안 들어감 · 비용은 수빈 이름으로', async () => {
  assert.deepEqual(NAMES.CHIEF, ['수빈', '실장']);
  assert.ok(!RULE_AGENTS.includes('CHIEF'));
  assert.ok(!J.ANALYSTS.includes('CHIEF'));
  assert.ok(!('CHIEF' in J.levels([])));
  assert.doesNotMatch(rosterKo(), /CHIEF/);
  const { KNOBS } = await import('../../app/js/tune.js').then(m => ({ KNOBS: m.knobTable().map(g => g.who) }));
  assert.ok(!KNOBS.includes('CHIEF'));
  fresh();
  J.addCost(DAY, 'CHIEF', 25);
  assert.deepEqual(J.costByAgent(DAY), [['CHIEF', 25]]);
});

test('🧑‍💼 저장 공간이 꽉 차도 오늘 보고는 남김 (최신이 맨 앞 → 뒤의 오래된 것부터 줄임) · 오늘 보고가 맨 앞이 아니어도 다시 안 부름', () => {
  fresh();
  for (let i = 0; i < 14; i++) C.saveChief({ date: `2026-12-${String(7 + i).padStart(2, '0')}`, lines: ['x'.repeat(400)] });
  assert.equal(C.chiefLog()[0].date, DAY);
  const ls = globalThis.localStorage, set = ls.setItem, used = () => [...mem.entries()].reduce((a, [k, v]) => a + k.length + v.length, 0), Q = used() + 500;
  ls.setItem = (k, v) => { const old = mem.get(k); mem.set(k, String(v)); if (used() > Q) { if (old == null) mem.delete(k); else mem.set(k, old); throw new Error('QuotaExceededError'); } };
  try { S.save('other', 'z'.repeat(1500)); } finally { ls.setItem = set; }
  const l = C.chiefLog();
  assert.ok(l.length < 14, '줄어듦');
  assert.equal(l[0].date, DAY, '오늘 보고는 남음');
  assert.ok(!l.some(r => r.date === '2026-12-07'), '가장 오래된 것부터 지움');
  const base = { cfg: { claudeKey: 'k', aiDailyBudgetKRW: 1000 }, st: { day: { aiKRW: 0 } }, ready: true, phase: 'trade', today: DAY };
  assert.equal(C.chiefSkip({ ...base, log: [{ date: '2026-12-19' }, { date: DAY }] }), '오늘 보고 끝');
  assert.equal(C.chiefSkip({ ...base, log: [{ date: '2026-12-19' }], tries: {} }), '');
});

test('🧾 다인 교훈·승우 복기 장부는 수빈 자료에선 원래 직원에 다시 합침 (자료 모양 그대로)', () => {
  fresh();
  S.save('aicost', { [DAY]: { INSP: 10, INSP_REFL: 5, ACE: 20, ACE_REV: 7, BULL: 3 } });
  const { e } = fakeEngine();
  const d = C.chiefData(e);
  assert.deepEqual(d.aiCostKRW.today, { ACE: 27, INSP: 15, BULL: 3 });
  assert.deepEqual(Object.keys(d.aiCostKRW.week), ['ACE', 'INSP', 'BULL'], '큰 순서 그대로');
  assert.ok(!/INSP_REFL|ACE_REV/.test(JSON.stringify(d)));
});
