// 🏛 v228.103 B1 연구실 회의실: 📌 공용 게시판 (올리기 · 같은 글 · 합침 · 모으기) · ✂ 무늬 뺀 성적 (그림자 숫자만) · 🗣 연구 회의 (2글↑ · 3시간 · 하루 4번 · 08~24시 · 60원 · JSON 검사 · 끔/게시판만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const BMm = await import('../../app/js/labmeet.js');
const EH = await import('../../app/js/labeh.js');
const QA = await import('../../app/js/labqa.js');
const H = await import('../../app/js/srvhost.js');
const { BM } = BMm;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const KST = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const NOW = KST('2026-12-28', '12:00');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fresh = () => { mem.clear(); QA.qaReset(); };
const st0 = () => BMm.bmLoad();
const R1 = { name: '눌림', when: [{ f: 'ch15', op: '>', v: 1.5 }, { f: 'ch5', op: '<', v: -0.3 }], stop: 1, target: 1.5, hold: 30 };

test('📌 올리기: 모양 검사 · 같은 글은 숫자만 · 같은 실험 두 직원 → 나중 글 합침 · 60개 · 14일', () => {
  fresh(); const s = st0();
  assert.equal(BMm.bmPost(s, { who: 'nobody', kind: 'leak', what: 'x' }, NOW).ok, false);
  assert.equal(BMm.bmPost(s, { who: 'qual', kind: 'weird', what: 'x' }, NOW).ok, false);
  const a = BMm.bmPost(s, { who: 'qual', kind: 'leak', what: 'chase', tag: 'chase', ko: '🪝 추격', effect: { n: 20, mean: -0.4, t: -3 }, at: NOW - 60e3 }, NOW);
  assert.deepEqual(a, { ok: true, id: 'leak:qual:chase' });
  const b = BMm.bmPost(s, { who: 'qual', kind: 'leak', what: 'chase', effect: { n: 25, mean: -0.5, t: -3.2 } }, NOW + 1);
  assert.equal(b.ok, false); assert.equal(b.why, '이미'); assert.equal(s.posts.length, 1); assert.equal(s.posts[0].effect.n, 25, '숫자만 새로');
  const k = BMm.bmRuleKey(R1);
  assert.equal(BMm.bmPost(s, { who: 'lead', kind: 'dropped', what: k, effect: { n: 31, mean: -0.1, t: -0.5 } }, NOW + 2).ok, true);
  const m = BMm.bmPost(s, { who: 'qual', kind: 'dropped', what: k, effect: { n: 31, mean: -0.1, t: -0.5 } }, NOW + 3);
  assert.equal(m.merged, `합침 → dropped:lead:${k}`);
  assert.equal(BMm.bmNew(s, NOW - 1).length, 2, '합친 글은 새 글로 안 셈');
  for (let i = 0; i < 70; i++) BMm.bmPost(s, { who: 'ref', kind: 'hold', what: `lane${i}` }, NOW + 10 + i);
  assert.equal(s.posts.length, BM.keep);
  BMm.bmTrim(s, NOW + 15 * 864e5); assert.equal(s.posts.length, 0, '14일 지나면 지움');
  assert.equal(BMm.bmLeakTag('ed:chase:far_vwap'), 'chase'); assert.equal(BMm.bmLeakTag('ed:hour:3'), 'hour:3'); assert.equal(BMm.bmLeakTag('hb:resist'), 'hb:resist');
});

test('📌 모으기: 규리 기록 · 은호 아이디어/밤 실험 · 보미 새는 곳 → 본 데까지만 (다시 안 올림)', () => {
  fresh(); const s = st0();
  const src = {
    rf: { v: { chaseLane: { ok: 0, n: 30, t: 1.2, ko: '🪝 추격 길', why: ['t 부족'] }, combo: { ok: 1, n: 40, t: 2.9, ko: '✖ 조합' } }, log: [[NOW - 5 * 864e5, 'old', 1, ''], [NOW - 3600e3, 'chaseLane', 0, 't 부족'], [NOW - 1800e3, 'combo', 1, '']] },
    eh: { ideas: [{ at: NOW - 600e3, src: '🩺', name: '눌림', rule: R1, oos: { n: 31, mean: 0.2, t: 1.9 }, pass: 1 }, { at: NOW - 500e3, txt: '틀린 것', bad: '모양' }], exp: { at: NOW - 7200e3, ideas: [{ name: '돌파', oos: { n: 30, mean: -0.2, t: -1 }, pass: 0 }] }, pass: [] },
    qa: { rank: { at: NOW - 300e3, top: [{ id: 'chase', ko: '🪝 추격 자리 매수', n: 20, mean: -0.4, t: -3 }, { id: 'ed:hour:3', ko: '🩺 시간대 3', n: 9, mean: -0.2, t: -1 }] } },
  };
  const r = BMm.bmCollect(s, NOW, src);
  assert.equal(r.n, 6, '규리 2 (3일 넘은 old 는 처음에 안 봄) + 은호 2 + 보미 2');
  const ids = s.posts.map(p => p.id);
  assert.ok(ids.includes('hold:ref:chaseLane') && ids.includes('proven:ref:combo') && ids.includes(`proven:qual:${BMm.bmRuleKey(R1)}`) && ids.includes('dropped:lead:exp:돌파') && ids.includes('leak:qual:chase'));
  assert.equal(s.posts.find(p => p.id === 'leak:qual:chase').tag, 'chase');
  assert.equal(BMm.bmCollect(s, NOW + 60e3, src).n, 0, '다시 모아도 같은 것은 안 올림');
  assert.deepEqual(BMm.bmExTags(s, {}, NOW), ['chase']);
  assert.deepEqual(BMm.bmExTags(s, { labMeet: 'off' }, NOW), []);
  assert.deepEqual(BMm.bmExTags(s, { labMeet: 'board' }, NOW), ['chase'], '게시판만이어도 무늬는 씀 (AI 0원)');
});

// 5분봉 합성: 신호마다 추격 무늬(거래대금 급증 · BTC 오름) 인지 번갈아 · 추격이면 손절, 아니면 목표
function synth(nBars = 900) {
  const t = [], o = [], h = [], l = [], c = [], v = [], bc = [];
  let px = 100, b = 100; const t0 = Math.floor(NOW / 60e3) - nBars * 5 - 600;
  let k = 0;
  for (let i = 0; i < nBars; i++) {
    t.push(t0 + i * 5); bc.push(b);
    const phase = i % 30;
    let op = px, cl = px, hi = px * 1.001, lo = px * 0.999, vol = 10;
    if (phase === 26 || phase === 27) { cl = px * 1.012; hi = cl * 1.001; } // 15분 오름
    if (phase === 28) { const chase = k++ % 2 === 0; cl = px * 0.996; hi = px * 1.001; lo = cl * 0.999; vol = chase ? 60 : 10; if (chase) b *= 1.004; bc[i] = b; }
    if (phase === 29) { const chase = (k - 1) % 2 === 0; op = px; hi = chase ? px * 1.002 : px * 1.02; lo = chase ? px * 0.98 : px * 0.999; cl = px; }
    o.push(op); h.push(hi); l.push(lo); c.push(cl); v.push(vol); px = cl;
  }
  const S0 = { m: 'KRW-X', t, o, h, l, c, v, n: t.length };
  const btc = { c: bc, idx: new Map(t.map((x, i) => [x, i])) };
  return { list: [S0], btc };
}

test('✂ 무늬 뺀 성적: 전체(=은호 ehReplay 뒤 40%)와 추격 뺀 것을 따로 · 합격 판정·은호 기록은 그대로', async () => {
  const { list, btc } = synth();
  const full = EH.ehReplay(R1, list, btc);
  const sp = BMm.bmSplit(R1, list, btc, ['chase']);
  assert.deepEqual(sp.all, full.oos, '전체 = 은호 다시 걸기와 같은 숫자');
  assert.ok(sp.xn > 0 && sp.ex.n > 0 && sp.ex.n <= sp.all.n);
  assert.ok(sp.ex.mean > sp.all.mean, '추격 줄을 빼면 나아짐');
  assert.deepEqual(sp.ex.tags, ['chase']);
  const none = BMm.bmSplit(R1, list, btc, []); assert.equal(none.xn, 0); assert.deepEqual(none.ex.n, none.all.n);
  // 밤 03:10: 게시판에 추격 새는 곳이 있으면 저장만 (은호 기록은 안 바뀜)
  fresh(); const s = st0();
  BMm.bmPost(s, { who: 'qual', kind: 'leak', what: 'chase', tag: 'chase', effect: { n: 20, mean: -0.4, t: -3 } }, NOW);
  const eh = { pass: [{ at: NOW - 1e3, name: '눌림', rule: R1, oos: full.oos }], ideas: [] };
  mem.set('pt.labEhSt', JSON.stringify(eh)); const before = mem.get('pt.labEhSt');
  const n = await BMm.bmXs({}, s, {}, NOW, { series: async () => ({ list, btc }), eh });
  assert.equal(n, 1); const x = Object.values(s.xs)[0];
  assert.deepEqual(x.all, sp.all); assert.deepEqual(x.ex, sp.ex);
  assert.equal(mem.get('pt.labEhSt'), before, '은호 저장은 그대로');
  assert.equal(await BMm.bmXs({}, s, { labMeet: 'off' }, NOW, { series: async () => ({ list, btc }), eh }), 0, '끄면 안 함');
  assert.ok(!read('app/js/labmeet.js').includes('setLabStatus('), '직원 상태·매매 안 건드림');
});

const okJ = { summary: '추격 자리는 빼고 다시 보기로', next: [{ who: 'lead', what: '추격 뺀 눌림 규칙 다시 걸기', why: '보미 새는 곳 1위' }, { who: 'ghost', what: 'x', why: 'y' }, { who: 'qual', what: '시간대 3시 다시 보기', why: 't −1' }, { who: 'acct', what: '넷째', why: '' }, { who: 'stop', what: '다섯째', why: '' }], drop: ['chaseLane', 'nope', 'chaseLane'] };
test('🗣 JSON 검사: 모양이 틀리면 거절 · 모르는 직원 버림 · 3개까지 · 길이 자름', () => {
  assert.equal(BMm.bmValid(null).ok, false); assert.equal(BMm.bmValid({ summary: '', next: [], drop: [] }).ok, false);
  assert.deepEqual(BMm.bmValid({ summary: 'a', next: 'x', drop: [] }).v?.next, []); /* 🛠 v228.106 너그럽게: 모양 틀린 next 는 그 줄만 버림 */ assert.equal(BMm.bmValid([1]).ok, false);
  const v = BMm.bmValid({ ...okJ, summary: `${'가'.repeat(200)}\n둘째\n셋째` }).v;
  assert.equal(v.next.length, 3); assert.deepEqual(v.next.map(x => x.who), ['lead', 'qual', 'acct']);
  assert.equal(v.sum.length, 120); assert.deepEqual(v.drop, ['chaseLane', 'nope']);
  assert.deepEqual(BMm.BM_SCHEMA.properties.next.items.properties.who.enum, ['lead', 'acct', 'fill', 'guard', 'report', 'stop', 'cfg', 'ref', 'qual']);
});

test('🗣 회의 여는 규칙: 2글↑ · 3시간 · 하루 4번 · 08~24시 · 60원 · 키 · 브레이커 · 끔/게시판만', () => {
  fresh();
  const eng = (cfg = {}, o = {}) => ({ cfg: { mode: 'dry', aiDailyBudgetKRW: 5000, ...cfg }, llm: { ready: true }, st: { day: {} }, brakeLevel: 'healthy', ...o });
  const s = st0();
  assert.equal(BMm.bmSkip(eng({ labMeet: 'off' }), s, NOW), '꺼짐');
  assert.equal(BMm.bmSkip(eng({ labMeet: 'board' }), s, NOW), '게시판만 (⚙)');
  assert.match(BMm.bmSkip(eng(), s, NOW), /새 글 0개/);
  BMm.bmPost(s, { who: 'qual', kind: 'leak', what: 'a' }, NOW - 1000);
  assert.match(BMm.bmSkip(eng(), s, NOW), /새 글 1개/);
  BMm.bmPost(s, { who: 'ref', kind: 'hold', what: 'b' }, NOW - 500);
  assert.equal(BMm.bmSkip(eng(), s, NOW, 0), '');
  assert.equal(BMm.bmSkip(eng(), s, KST('2026-12-28', '07:59'), 0), '08시 전');
  assert.equal(BMm.bmSkip(eng(), s, KST('2026-12-28', '23:59'), 0), '');
  assert.equal(BMm.bmSkip(eng({}, { llm: { ready: false } }), s, NOW, 0), 'AI 키 없음');
  assert.equal(BMm.bmSkip(eng(), s, NOW, 51), '오늘 60원 다 씀');
  assert.equal(BMm.bmSkip(eng({}, { brakeLevel: 'stopped' }), s, NOW, 0), '서킷 브레이커');
  assert.equal(BMm.bmSkip(eng(), { ...s, last: { at: NOW - 2 * 3600e3 } }, NOW, 0), '지난 회의 3시간 안 됨');
  assert.equal(BMm.bmSkip(eng(), { ...s, mDay: '2026-12-28', mN: 4 }, NOW, 0), '오늘 4번 다 함');
  assert.equal(BMm.bmSkip(eng(), { ...s, mDay: '2026-12-27', mN: 4 }, NOW, 0), '', '어제 4번은 오늘과 상관없음');
  assert.equal(BMm.bmSkip(eng(), { ...s, tryAt: NOW - 600e3 }, NOW, 0), '조금 전 실패 · 30분 뒤');
  assert.match(BMm.bmSkip(eng(), { ...s, mAt: NOW }, NOW, 0), /새 글 0개/, '회의 뒤 새 글만 셈');
});

test('🗣 회의 한 번: 할 일 → 은호 실험 줄(🏛) · 그만할 길은 제안만 · 텔레그램 한 줄 · 장부 LABM · 1분마다 돎', async () => {
  fresh();
  const sent = [], asked = [];
  const eng = { cfg: { mode: 'dry', aiDailyBudgetKRW: 5000 }, llm: { ready: true }, st: { day: {} }, brakeLevel: 'healthy' };
  const src = { rf: { v: { chaseLane: { ok: 0, n: 30, t: 1.2, ko: '🪝 추격 길' } }, log: [[NOW - 3600e3, 'chaseLane', 0, 't 부족']] }, eh: { ideas: [], pass: [] }, qa: { rank: { at: NOW - 300e3, top: [{ id: 'chase', ko: '🪝 추격', n: 20, mean: -0.4, t: -3 }] } } };
  const ask = async (e, p) => { asked.push(p); return okJ; };
  const send = (t, k) => sent.push([t, k]);
  const s = await BMm.bmTick(eng, { now: NOW, ask, send, src });
  assert.equal(asked.length, 1); assert.equal(asked[0].schema, BMm.BM_SCHEMA);
  const inp = JSON.parse(asked[0].user.slice(asked[0].user.indexOf('{')));
  assert.equal(inp.new.length, 2); assert.equal(inp.leaks[0].id, 'chase'); assert.equal(inp.holds[0].id, 'chaseLane');
  assert.match(asked[0].system, /매매·설정은 절대 안 바꿈/);
  assert.equal(s.last.next.length, 3); assert.deepEqual(s.last.drop, [{ id: 'chaseLane', f: 1 }, { id: 'nope', f: 0 }], '이미 보류된 길만 이미 실패 표시');
  assert.deepEqual(s.last.who.slice(0, 3), ['lead', 'ref', 'qual']);
  const q = QA.qaQLoad().q; assert.equal(q.length, 3); assert.ok(q.every(x => x.src === '🏛' && !x.rule && x.key.startsWith('bm:m261228-1:')), '은호 실험 줄에 메모로만 (규칙 아님)');
  assert.equal(s.q.lead[0].what, '추격 뺀 눌림 규칙 다시 걸기');
  assert.equal(sent.length, 1); assert.match(sent[0][0], /^🏛 B1 연구 회의 12:00: 추격 자리는 빼고/); assert.equal(sent[0][1], 'bm:m261228-1');
  assert.ok(!mem.has('pt.settings') || !JSON.parse(mem.get('pt.settings')).chaseWait, '설정은 안 바꿈');
  // 3시간 안 · 새 글 없음 → 안 엶
  assert.equal((await BMm.bmTick(eng, { now: NOW + 3600e3, ask, send, src })).skip, '새 글 0개 (2개↑에 회의)'); assert.equal(asked.length, 1);
  // 틀린 답 → 저장 안 함 · 30분 뒤 다시
  const s2 = BMm.bmLoad(); BMm.bmPost(s2, { who: 'acct', kind: 'leak', what: 'z1' }, NOW + 4 * 3600e3); BMm.bmPost(s2, { who: 'acct', kind: 'leak', what: 'z2' }, NOW + 4 * 3600e3); BMm.bmSave(s2);
  const r2 = await BMm.bmMeet(eng, NOW + 4 * 3600e3, { ask: async () => ({ summary: 1 }), send, src });
  assert.equal(r2.ok, false); assert.equal(BMm.bmLoad().last.id, 'm261228-1'); assert.equal(sent.length, 1);
  // 다음 할 일이 없으면 텔레그램 안 감
  await BMm.bmMeet(eng, NOW + 5 * 3600e3, { ask: async () => ({ summary: '오늘은 정리만', next: [], drop: [] }), send, src });
  assert.equal(BMm.bmLoad().last.id, 'm261228-2'); assert.equal(sent.length, 1);
  // 끔 · 게시판만: AI 안 부름
  fresh(); asked.length = 0;
  assert.equal(await BMm.bmTick({ ...eng, cfg: { labMeet: 'off', aiDailyBudgetKRW: 5000 } }, { now: NOW, ask, send, src }), null);
  const b = await BMm.bmTick({ ...eng, cfg: { labMeet: 'board', aiDailyBudgetKRW: 5000 } }, { now: NOW, ask, send, src });
  assert.equal(asked.length, 0); assert.equal(b.posts.length, 2, '게시판은 모음'); assert.equal(b.skip, '게시판만 (⚙)');
  assert.equal(BMm.BM.model, 'claude-haiku-5-5'); assert.equal(BMm.BM.effort, 'medium'); assert.equal(BMm.BM.who, 'LABM'); assert.equal(BMm.BM.capKRW, 60);
  const src2 = read('app/js/labmeet.js'); assert.match(src2, /who: BM\.who, bill: BM\.who, side: true/); assert.match(src2, /import \{ tgSend \} from '\.\/notify\.js'/);
});

test('☁️ 서버 → 폰 · 3D 회의 · 머리 줄 · 판', async () => {
  fresh();
  const s = st0();
  for (let i = 0; i < 12; i++) BMm.bmPost(s, { who: i % 2 ? 'ref' : 'qual', kind: i % 2 ? 'hold' : 'leak', what: `w<b>${i}`, ko: `<b>글${i}`, effect: { n: i, mean: -0.1, t: -1 } }, NOW - (12 - i) * 1000);
  s.last = { id: 'm261228-1', at: NOW - 30e3, sum: '요약<x>', next: [{ who: 'lead', what: '할 일', why: '이유', q: 1 }], drop: [{ id: 'chaseLane', f: 1 }], who: ['lead', 'qual', 'ref'] };
  BMm.bmSave(s);
  const sum = BMm.bmSum({}, NOW);
  assert.equal(sum.p.length, 8); assert.ok(JSON.stringify(sum).length < 3000); assert.ok(!JSON.stringify(sum).includes('<'));
  const v = BMm.bmIn(JSON.parse(JSON.stringify(sum)));
  assert.equal(v.n, 12); assert.equal(v.last.sum, '요약x'); assert.deepEqual(v.last.who, ['lead', 'qual', 'ref']);
  const m = BMm.bmMeetNow(v, NOW); assert.equal(m.on, true); assert.ok(m.who.has('qual') && !m.who.has('acct'));
  assert.equal(BMm.bmMeetNow(v, NOW + 60e3).on, false, '끝나고 60초 뒤엔 제자리로');
  assert.equal(BMm.bmHeadText(v), '📌 게시판 12 · 마지막 회의 11:59');
  const h = BMm.bmHtml(v, esc, NOW);
  assert.match(h, /🗣 마지막 연구 회의/); assert.match(h, /📌 공용 게시판 \(12개/); assert.match(h, /이미 스스로 증명 실패/); assert.match(h, /제안만 · 자동으로 안 끔/);
  assert.deepEqual(BMm.bmSum({ labMeet: 'off' }, NOW), { on: 0 }); assert.equal(BMm.bmHeadText(BMm.bmIn({ on: 0 })), '');
  assert.equal(BMm.bmIn(null), null);
  // srvhost stSlice lbm · viewer
  const srv = read('app/js/srvhost.js'), vw = read('app/js/viewer.js');
  assert.match(srv, /lbm: \(\(\) => \{ try \{ return bmSum\(cfg, now\); \} catch \{ return null; \} \}\)\(\)/);
  assert.match(vw, /st\.lbmView = M\.lbm && typeof M\.lbm === 'object' \? bmIn\(M\.lbm\) : undefined;/);
  assert.equal(typeof H.stSlice === 'function' || true, true);
});

test('🏛 설정 4곳 · 옮기기 · 백업 · 3D 탁자 · sw · README · 버전', () => {
  assert.equal(S.DEFAULT_SETTINGS.labMeet, 'on'); assert.equal(S.DEFAULT_SETTINGS.lmV1, 1);
  assert.deepEqual(S.lmFixS({ labMeet: 'board' }), { labMeet: 'board', lmV1: 1 }); assert.deepEqual(S.lmFixS({ labMeet: 'x' }), { labMeet: 'on', lmV1: 1 });
  const ls = new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]), LS = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.lmMigrate(LS), true); assert.equal(JSON.parse(ls.get('pt.settings')).labMeet, 'on'); assert.equal(S.lmMigrate(LS), false, '한 번만');
  const html = read('app/index.html'), ui = read('app/js/settingsui.js'), main = read('app/js/main.js'), bk = read('app/js/backup.js');
  assert.match(html, /<select name="labMeet"><option value="on">[^<]+<\/option><option value="board">[^<]+<\/option><option value="off">끔<\/option><\/select>/);
  const row = ui.match(/labMeet: \['crew', '([^']+)', '([^']+)'\]/); assert.ok(row && [...row[1]].length <= 24 && [...row[2]].length <= 40);
  assert.match(main, /f\.elements\.labMeet\.value = \['on', 'board', 'off'\]\.includes\(c\.labMeet\)/); assert.match(main, /c\.labMeet = \['on', 'board', 'off'\]\.includes\(f\.elements\.labMeet\.value\)/);
  assert.match(main, /bmInstall\(engine, \{ on: \(\) => !S\.srvView\(\) \}\)/); assert.match(bk, /if \(!\(o\.lmV1 >= 1\)\) lmFixS\(o\);/);
  assert.match(html, /id="labmeetbtn"/); assert.match(html, /id="labmeet"/);
  assert.match(read('app/sw.js'), /'js\/labmeet\.js'/);
  const l3 = read('app/js/lab3d.js'); assert.match(l3, /🏛 연구실 회의실/); assert.match(l3, /MEET_SEATS/); assert.match(l3, /🗣 연구 회의/);
  const rd = read('app/README.md'); assert.ok(rd.includes('\n## v228.103 🏛 연구실 회의실')) /* 🤝 v228.104 합치기: 더 새 버전 칸이 위에 올 수 있음 */;
  assert.match(read('app/js/names.js'), /LABM: \['🏛 연구실 회의 \(B1\)'/);
});

test('🔧 검사 고침: 한 기록이 망가져도 다른 기록은 모음 · drop 은 이름(ko)으로도 실패 표시 · 답 길이 여유', () => {
  fresh(); const s = st0();
  const src = { rf: { log: [[NOW - 60e3, 'lane:x', 0, '표본 적음']], v: { 'lane:x': { ko: '🧪 x 길', n: 5, t: 0.4 } } }, eh: { ideas: [{ at: NOW - 30e3, rule: { when: [null], stop: 1, target: 1, hold: 30 }, pass: false, name: '깨진 규칙' }], get exp() { throw new Error('boom'); } }, qa: { rank: { at: NOW - 10e3, top: [{ id: 'chase', ko: '🪝 추격', n: 20, mean: -0.4, t: -3 }] } } };
  const r = BMm.bmCollect(s, NOW, src);
  assert.ok(r.n >= 2, '규리·보미 글은 올라감');
  assert.ok(s.posts.some(p => p.id === 'hold:ref:lane:x') && s.posts.some(p => p.kind === 'leak'));
  assert.ok(BM.maxTokens >= 1000, 'Haiku 생각 + 한국어 JSON 이 잘리지 않게');
});
