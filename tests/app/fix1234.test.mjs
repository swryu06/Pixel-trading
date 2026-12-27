// 🛠 v228.106 회의실 실패 고침 · AI 자리 코인 확인 · 그리드 손해 줄이기 · 호가 기록
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const BMm = await import('../../app/js/labmeet.js');
const SO = await import('../../app/js/seatorg.js');
const GG = await import('../../app/js/gridguard.js');
const G = await import('../../app/js/strong.js');
const UB = await import('../../app/js/unblock.js');
const QA = await import('../../app/js/labqa.js');
const ED = await import('../../app/js/entrydip.js');
const UI = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const KST = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const NOW = KST('2026-12-28', '15:27');
const DAY = 864e5;
const fresh = () => { mem.clear(); try { QA.qaReset(); } catch { /* */ } };

// ── 1) 🏛 회의실
const okJ = { summary: '추격 자리는 빼고 다시 보기', next: [{ who: 'lead', what: '추격 뺀 눌림 규칙', why: 't −3' }], drop: [] };
test('1) 답 읽기: 코드 울타리 · 앞뒤 글 · 첫 {...} · 잘린 답은 null', () => {
  assert.deepEqual(BMm.bmParse('```json\n' + JSON.stringify(okJ) + '\n```'), okJ);
  assert.deepEqual(BMm.bmParse('회의 정리입니다:\n' + JSON.stringify(okJ) + '\n이상입니다 {끝}'), okJ);
  assert.deepEqual(BMm.bmParse('```\n' + JSON.stringify(okJ)), okJ, '닫는 울타리 없음');
  assert.equal(BMm.bmParse('{"summary":"a","next":[{"who":"qual","what":"x"},{"who"'), null, '잘린 답의 안쪽 조각을 답으로 안 읽음');
  assert.equal(BMm.bmParse(''), null); assert.equal(BMm.bmParse('[1,2]'), null);
  assert.equal(BMm.bmParse('{"summary":"a {b} \\"q\\""}').summary, 'a {b} "q"');
});
test('1) 검사 너그럽게: 모르는 직원은 그 줄만 · 이름으로도 찾음 · 길이 자름 · next·drop 없어도', () => {
  const r = BMm.bmValid({ summary: '정리', next: [{ who: 'ceo', what: '대표님 일', why: 'x' }, { who: '🩺보미', what: '가'.repeat(90), why: '나'.repeat(120) }, { who: 'acct', what: '' }], drop: 'chase' });
  assert.equal(r.ok, true); assert.deepEqual(r.v.next.map(x => x.who), ['qual']); assert.equal(r.v.next[0].what.length, 60); assert.equal(r.v.next[0].why.length, 80); assert.deepEqual(r.v.drop, ['chase']);
  assert.equal(BMm.bmValid({ summary: '요약만' }).ok, true);
  assert.equal(BMm.bmValid({ next: [{ who: 'lead', what: 'x' }] }).v.sum, '다음 할 일 1개');
  assert.equal(BMm.bmValid({ next: [{ who: 'ceo', what: 'x' }] }).ok, false);
  assert.equal(BMm.bmWho('보미'), 'qual'); assert.equal(BMm.bmWho('LEAD'), 'lead'); assert.equal(BMm.bmWho('누구'), null);
});
test('1) 토큰 4000 · 깊게 생각 · 글만 온 답·오류에 붙은 글도 읽음', async () => {
  assert.equal(BMm.BM.maxTokens, 4000); assert.equal(BMm.BM.capKRW, 60);
  const calls = [];
  const eng = r => ({ llm: { ask: async q => { calls.push(q); if (r instanceof Error) throw r; return r; } } });
  assert.deepEqual(await BMm.bmAsk(eng({ text: '설명\n```json\n' + JSON.stringify(okJ) + '\n```' }), { system: 's', user: 'u', schema: {} }), okJ);
  assert.equal(calls[0].think, 'adaptive'); assert.equal(calls[0].maxTokens, 4000); assert.equal(calls[0].noThink, undefined);
  const e = Object.assign(new Error('AI 응답을 읽지 못했습니다'), { text: '여기 있어요 ' + JSON.stringify(okJ) + ' 끝' });
  assert.deepEqual(await BMm.bmAsk(eng(e), { system: 's', user: 'u' }), okJ);
  await BMm.bmAsk(eng({ json: okJ }), { system: 's', user: 'u' }, { noThink: true }); assert.equal(calls.at(-1).noThink, true); assert.equal(calls.at(-1).think, undefined);
  await assert.rejects(BMm.bmAsk(eng({ text: '죄송합니다' }), { system: 's', user: 'u' }), /읽지 못했습니다/);
  assert.equal(BMm.bmWhy(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)')), '답이 잘림');
  assert.equal(BMm.bmWhy(Object.assign(new Error('Request timed out.'), {})), '시간 초과 (60초)');
  assert.equal(read('app/js/llm.js').includes('🛠 v228.106'), false, 'llm.js 는 고정 파일 (회의실이 스스로 읽음)');
});
const prep = () => { const s = BMm.bmLoad(); BMm.bmPost(s, { who: 'acct', kind: 'leak', what: 'z1' }, NOW - 60e3); BMm.bmPost(s, { who: 'acct', kind: 'leak', what: 'z2' }, NOW - 60e3); BMm.bmSave(s); };
const engM = { cfg: { mode: 'dry', aiDailyBudgetKRW: 5000 }, llm: { ready: true }, st: { day: {} }, brakeLevel: 'healthy' };
const src = { rf: { v: {} }, eh: { ideas: [], pass: [] }, qa: { rank: { top: [] } } };
test('1) 잘림 → 같은 회의에서 생각 끄고 한 번만 · 상한이면 안 함 · 실패 이유가 판에 보임 · 30분 뒤', async () => {
  fresh(); prep();
  const asked = [], cut = Object.assign(new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'), { text: '{"summary":"자르' });
  const ask = async (e, p, o = {}) => { asked.push(o); if (!o.noThink) throw cut; return okJ; };
  const r = await BMm.bmMeet(engM, NOW, { ask, send: () => {}, src, cost: () => 5 });
  assert.equal(r.ok, true); assert.deepEqual(asked.map(o => !!o.noThink), [false, true]);
  // 상한 가까움 → 다시 안 함 · 이유 남김
  fresh(); prep(); asked.length = 0;
  const r2 = await BMm.bmMeet(engM, NOW, { ask, send: () => {}, src, cost: () => 55 });
  assert.equal(r2.ok, false); assert.equal(asked.length, 1, '60원 상한을 넘을 다시 묻기는 안 함');
  const s = BMm.bmLoad(); assert.equal(s.err.why, 'AI 실패: 답이 잘림');
  assert.equal(BMm.bmSkip(engM, s, NOW + 60e3, 5), '실패 (답이 잘림) · 30분 뒤');
  assert.notEqual(BMm.bmSkip(engM, s, NOW + 31 * 60e3, 5).startsWith('실패'), true, '30분 뒤 다시');
  const v = BMm.bmIn(BMm.bmSum({}, NOW + 60e3, { ...s, skip: BMm.bmSkip(engM, s, NOW + 60e3, 5) }));
  assert.deepEqual(v.er, [NOW, 'AI 실패: 답이 잘림']);
  const h = BMm.bmHtml(v, x => String(x), NOW + 60e3);
  assert.match(h, /지금 안 하는 이유: 실패 \(답이 잘림\) · 30분 뒤/); assert.match(h, /⚠ 마지막 실패 15:27 · AI 실패: 답이 잘림/);
  // 울타리·앞 글·모르는 직원 섞인 진짜 같은 답 → 회의 됨
  fresh(); prep();
  const real = '네, 회의 결과입니다.\n```json\n{"summary":"보미가 찾은 추격 손해를 은호가 다시 봄","next":[{"who":"대표","what":"설정 바꾸기","why":"x"},{"who":"lead","what":"추격 뺀 눌림 다시","why":"t −3"},{"who":"보미","what":"호가 기록 확인","why":"14건 없음"}],"drop":["chaseLane"]}\n```\n감사합니다.';
  const llm = { ready: true, ask: async () => { throw Object.assign(new Error('AI 응답을 읽지 못했습니다'), { text: real }); } };
  const r3 = await BMm.bmMeet({ ...engM, llm }, NOW, { send: () => {}, src, cost: () => 0 });
  assert.equal(r3.ok, true); const L = BMm.bmLoad().last; assert.deepEqual(L.next.map(x => x.who), ['lead', 'qual']); assert.equal(BMm.bmLoad().err, undefined);
});

// ── 2) AI 자리 출신
const P = (m, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 100 }, ...o });
test('2) 출신 꼬리표: 보통 · 💪 더하기 · 🚪 하락분 빼고/자리 · 📉 낮춘 기준', () => {
  const a = P('KRW-A'), j = P('KRW-J', { sgInj: 1 }), u = P('KRW-U'), w = P('KRW-W'), b = P('KRW-L');
  const rows = [{ p: a, best0: 2 }, { p: j, best0: 1.5 }, { p: u, best0: 1.3, b0o: 0.8, ubA: 0.5 }, { p: w, best0: 1.6 }, { p: b, best0: 1.1 }];
  assert.deepEqual(SO.soOrigins([a, j, u, w, b], { rows, min: 1, old0: [a, j, u, b], bl: true }), { 'KRW-A': 'n', 'KRW-J': 'j', 'KRW-U': 'u', 'KRW-W': 'u', 'KRW-L': 'b' });
  assert.deepEqual(SO.soOrigins([a, b], { rows, min: 1 }), { 'KRW-A': 'n', 'KRW-L': 'n' }, '📉 꺼짐이면 보통');
  assert.deepEqual(SO.soOrigins([a, w], { rows, min: 1, old0: [a], seats0: [a] }), { 'KRW-A': 'n', 'KRW-W': 'n' }, '💪 강한 순서(alt)로만 들어온 코인은 🚪 아님');
  const src2 = read('app/js/agents.js');
  assert.match(src2, /ctx\.snap\.sgM\.o = soOrigins\(/); assert.match(src2, /ubOn = ubOn0 && soLive\('u', Date\.now\(\), undefined, ctx\.cfg\)/);
});
const row = (o, v, at, k = 'c') => ({ m: `KRW-${o}${at}`, at, px: 1, rt: 0.2, k, o, g: [v, v, v], ...(k === 'o' ? { s: 1 } : {}) });
test('2) 💪 더하기 자리가 보통보다 나쁨 (12줄 · t ≤ −1.5 · 평균 < 0) → 켤 때 바로 3일 기록만 · 보통 자리는 그대로 · 3일 뒤 다시', () => {
  fresh(); const T0 = NOW - 2 * DAY, rows = [];
  for (let i = 0; i < 14; i++) rows.push(row('j', -0.8 + (i % 3) * 0.1, T0 + i * 3600e3), row('n', 0.2 + (i % 3) * 0.1, T0 + i * 3600e3 + 1));
  for (let i = 0; i < 5; i++) rows.push(row('u', 0.3, T0 + i * 3600e3 + 2));
  const ck = SO.soCheck(rows, 'j'); assert.equal(ck.bad, true); assert.equal(ck.n, 14); assert.ok(ck.t <= -1.5);
  assert.equal(SO.soCheck(rows, 'u').bad, false, '🚪 자리는 12줄 안 됨');
  assert.equal(SO.soTick({ meetUnblock: 'on' }, rows, NOW), null, "⚙ 'on' = 되돌림 없음");
  mem.set('pt.sgBook', JSON.stringify({ v: 1, rows }));
  const eng = { cfg: { meetUnblock: 'auto' }, polls: [{ at: NOW, px: {} }] };
  const r = SO.soTick(eng.cfg, SO.soBook(), NOW); assert.match(r.say[0], /💪 강한 코인 더하기 자리 14줄 .* → 3일 기록만/);
  assert.equal(SO.soLive('j', NOW + 60e3), false); assert.equal(SO.soLive('u', NOW + 60e3), true, '다른 몫과 보통 자리는 그대로');
  assert.equal(SO.soLive('j', NOW + 60e3, undefined, { meetUnblock: 'on' }), true, "쉬는 중에 ⚙ 'on' 으로 바꾸면 되돌림 없음");
  assert.equal(SO.soCheck([...rows, ...Array.from({ length: 20 }, (_, i) => ({ ...row('n', -5, T0 + i), lv: 1 }))], 'j').bm, SO.soCheck(rows, 'j').bm, '실전 영향(lv) 줄은 보통 기준에 안 섞임');
  assert.equal(SO.soTick(eng.cfg, rows, NOW + 60e3), null, '쉬는 중엔 다시 안 봄');
  const back = SO.soTick(eng.cfg, rows, NOW + 3 * DAY + 1); assert.match(back.say[0], /다시 실전/); assert.equal(SO.soLive('j', NOW + 3 * DAY + 2), true);
  assert.equal(SO.soCheck(rows, 'j', SO.soState().j.cut).n, 0, '그 뒤 줄만 셈');
  assert.match(read('app/js/strong.js'), /if \(!this\.soBoot\) \{ this\.soBoot = 1; try \{ soTick\(/);
  assert.match(read('app/js/strong.js'), /!\(ubOnNow\(this\.cfg\) && soLive\('j', Date\.now\(\), undefined, this\.cfg\)\)/);
});
test('2) 회의 줄에 출신 o · 기록만일 때 그림자 줄 k o · 표 · 카드 · ☁️ 서버 → 폰', () => {
  fresh();
  const picks = [P('KRW-A'), P('KRW-J', { sgInj: 1 }), P('KRW-U')];
  const snap = { picks, sgM: { old: ['KRW-A', 'KRW-J'], alt: ['KRW-A', 'KRW-J'], live: 0, o: { 'KRW-A': 'n', 'KRW-J': 'j' }, sh: { u: ['KRW-U'] } } };
  const rs = { strong: ['KRW-S'], by: { 'KRW-S': { px: 50 } } };
  const out = G.sgMeetRows({ board: [] }, snap, rs, {}, NOW, [], { jSh: true });
  assert.deepEqual(out.filter(r => r.k === 'c').map(r => [r.m, r.o]), [['KRW-A', 'n'], ['KRW-J', 'j']]);
  assert.deepEqual(out.filter(r => r.k === 'o').map(r => [r.m, r.o, r.s]), [['KRW-U', 'u', 1], ['KRW-S', 'j', 1]]);
  assert.ok(out.some(r => r.k === 'i' && r.m === 'KRW-S'), '💪 연습 줄은 그대로');
  assert.equal(G.sgMeetRows({ board: [] }, { picks, sgM: { old: ['KRW-A'], alt: ['KRW-A'], live: 0 } }, null, {}, NOW).find(r => r.k === 'c').o, undefined, '예전 회의 모양은 꼬리표 없음');
  const rows = [row('n', 0.1, NOW - 3600e3), row('n', 0.3, NOW - 7200e3), row('j', -0.5, NOW - 3600e3), row('j', -0.3, NOW - 7200e3), row('u', 0.2, NOW - 3600e3, 'o')];
  mem.set('pt.sgBook', JSON.stringify({ v: 1, rows }));
  const t = SO.soTable(rows, NOW); assert.deepEqual(t.map(x => x.slice(0, 3)), [['n', 2, 0.2], ['j', 2, -0.4], ['u', 1, 0.2], ['b', 0, null]]);
  const cfg = { meetUnblock: 'auto' }, us = UB.ubIn(JSON.parse(JSON.stringify(UB.ubSlim(cfg, [], NOW))));
  assert.deepEqual(us.so.r[1], ['j', 2, -0.4, -4]);
  const h = UB.ubHtml(cfg, us); assert.match(h, /AI 자리 출신/); assert.match(h, /💪 강한 코인 더하기<\/td><td>2<\/td>/);
  const sk = G.sgIn(JSON.parse(JSON.stringify(G.sgSum(null, cfg, NOW, { rows }))));
  assert.ok(sk.O); assert.match(G.sgCard(sk), /🪑 AI 자리 출신/); assert.ok(G.sgLines(sk).some(l => l.startsWith('🪑 AI 자리 출신')));
  assert.equal(UB.ubSlim({ meetUnblock: 'off' }, [], NOW), undefined);
  // 🩺 보미: 보통 자리만 base · 더하기·🚪 자리는 따로 · strongPick 탓 아님
  const q = QA.qaSgRows({ sgPhase: () => 'shadow' }, { rows, now: NOW });
  assert.deepEqual(q.map(x => [x.id, x.n]), [['base', 2], ['inj', 2]]);
  assert.equal(QA.qaFix('ext:sg:base').set, ''); assert.equal(QA.qaFix('ext:sg:inj').set, 'meetUnblock'); assert.equal(QA.qaFix('ext:sg:ubs').set, 'meetUnblock');
  assert.match(read('app/js/srvhost.js'), /ub: \(\(\) => \{ try \{ return ubSlim\(/); assert.match(read('app/js/viewer.js'), /st\.ub = ubIn\(M\.ub\)/);
});

// ── 3) 그리드 지키기
const gt = (pct, gg, at, o = {}) => ({ via: 'grid', mode: 'dry', pct, gg, opened: new Date(at).toISOString(), at: new Date(at + 600e3).toISOString(), market: 'KRW-G', ...o });
test('3) 특징 · 걸리는 이유 · 끔이면 아무것도 안 적음', () => {
  const polls = [{ at: NOW - 200e3, px: { 'KRW-G': 101 } }, { at: NOW - 61e3, px: { 'KRW-G': 100.3 } }, { at: NOW, px: { 'KRW-G': 100 } }];
  const f = GG.ggFeat({ polls, m: 'KRW-G', px: 100, sp: 0.2, now: NOW });
  assert.deepEqual(f, { sp: 0.2, m1: -0.299, m3: -0.99 });
  assert.deepEqual(GG.ggSkip(f), ['sp', 'f1', 'f3']); assert.deepEqual(GG.ggSkip({ sp: 0.1, m1: 0.05, m3: null }), []);
  assert.equal(GG.ggCheck({ gridGuard: 'off' }, { polls, m: 'KRW-G', px: 100, sp: 0.2 }, NOW), null);
  assert.equal(GG.ggCheck({}, { polls, m: 'KRW-G', px: 100, sp: 0.2 }, NOW), null, '칸 없는 옛 설정 = 끔');
  fresh(); const c = GG.ggCheck({ gridGuard: 'auto' }, { polls, m: 'KRW-G', px: 100, sp: 0.2 }, NOW);
  assert.equal(c.live, false); assert.deepEqual(c.meas, { gg: 1, ggr: 'sp,f1,f3', ggf: [0.2, -0.299, -0.99] });
});
test('3) 그림자 → 증명(심판) → 실전 → 20건 나쁘면 3일 → 다시 연습', () => {
  fresh(); const cfg = { gridGuard: 'auto' };
  assert.match(GG.ggStep(cfg, [], NOW).say, /연습 시작/);
  const T = []; for (let i = 0; i < 24; i++) { const at = NOW + i * 4 * 3600e3; T.push(gt(i % 2 ? -0.6 - (i % 3) * 0.05 : 0.3 + (i % 4) * 0.05, i % 2, at)); }
  const P = GG.ggProof(T, NOW); assert.equal(P.pass, true); assert.ok(P.sn >= 6 && P.kn >= 6 && P.days >= 3);
  const t1 = NOW + 5 * DAY; let refd = null;
  assert.equal(GG.ggStep(cfg, T, t1, { ref: () => false }), null, '심판 보류 → 연습 그대로');
  assert.match(GG.ggStep(cfg, T, t1, { ref: (id, x) => { refd = [id, x()]; return true; } }).say, /증명 .* → 실전/);
  assert.equal(refd[0], 'gg'); assert.equal(refd[1].rows.length, P.sn);
  assert.equal(GG.ggPhase(t1 + 1), 'live'); assert.equal(GG.ggCheck(cfg, { sp: 0.05 }, t1 + 1).live, true);
  assert.equal(GG.ggStep({ gridGuard: 'shadow' }, T, t1 + 2), null);
  const L = []; for (let i = 0; i < 20; i++) L.push(gt(-0.5 - (i % 3) * 0.1, 0, t1 + 60e3 + i * 3600e3, { ggl: 1 }));
  const back = GG.ggStep(cfg, [...T, ...L], t1 + 2 * DAY); assert.match(back.say, /3일 예전 방식/); assert.equal(GG.ggPhase(t1 + 2 * DAY + 1), 'rest');
  assert.equal(GG.ggCheck(cfg, { sp: 0.05 }, t1 + 2 * DAY + 1).live, false, '쉬는 중엔 예전처럼 삼');
  assert.match(GG.ggStep(cfg, [], t1 + 6 * DAY).say, /다시 연습/); assert.equal(GG.ggPhase(t1 + 6 * DAY + 1), 'shadow');
  const sl = GG.ggIn(JSON.parse(JSON.stringify(GG.ggSlim(cfg, T, t1 + 6 * DAY + 1)))); assert.equal(sl.ph, 'shadow'); assert.match(GG.ggLine(cfg, sl), /🛠 📦 그리드 지키기: 연습/);
  assert.equal(GG.ggSlim({}, T, NOW), undefined);
});
test('3) 그리드 연결 · 설정 4곳 · 옮기기 · 명부 · 증명 장치 키 · sw · 서버 → 폰', () => {
  const g = read('app/js/grid.js');
  assert.match(g, /if \(gg\?\.live && gg\.skip\.length\) \{/); assert.match(g, /spM: sp, meas,/); assert.match(g, /E\.edSprPut\(P\.id, P\.openedAt, sp/);
  assert.doesNotMatch(g, /spread: sp/, 'sp0(처음 손절 %) 칸과 안 섞음');
  assert.match(read('app/js/codebuy.js'), /spM: fin\(o\.spM\) \? o\.spM : o\.spread/);
  assert.equal(S.DEFAULT_SETTINGS.gridGuard, 'auto'); assert.equal(S.DEFAULT_SETTINGS.ggV1, 1);
  const [grp, label, hint] = UI.FIELDS.gridGuard; assert.equal(grp, 'proof'); assert.ok([...label].length <= 24 && [...hint].length <= 40, `${label} ${hint}`);
  assert.match(read('app/index.html'), /<select name="gridGuard"><option value="auto">/);
  const mj = read('app/js/main.js'); assert.match(mj, /f\.elements\.gridGuard\.value = \['shadow', 'off'\]/); assert.match(mj, /c\.gridGuard = \['shadow', 'off'\]/); assert.match(mj, /ggBoard\(\) \/\* 🛠 v228\.106/);
  const ls = new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]), L = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.ggMigrate(L), true); assert.equal(JSON.parse(ls.get('pt.settings')).gridGuard, 'auto'); assert.equal(S.ggMigrate(L), false);
  const ls2 = new Map([['pt.settings', JSON.stringify({ gridGuard: 'off' })]]); S.ggMigrate({ getItem: k => ls2.get(k) ?? null, setItem: (k, v) => ls2.set(k, v) }); assert.equal(JSON.parse(ls2.get('pt.settings')).gridGuard, 'off', '고른 값은 그대로');
  assert.equal(S.ggFixS({}).gridGuard, 'auto'); assert.match(read('app/js/backup.js'), /if \(!\(o\.ggV1 >= 1\)\) ggFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('gridGuardSt') && B.LEVER_KEYS.includes('seatOrgSt'));
  const sw = read('app/sw.js'); assert.match(sw, /'js\/seatorg\.js'/); assert.match(sw, /'js\/gridguard\.js'/);
  assert.match(read('app/js/proofboard.js'), /plRegister\(\{ id: 'gridGuard'/);
  assert.match(read('app/js/srvhost.js'), /gg: \(\(\) => \{ try \{ const md0/); assert.match(read('app/js/viewer.js'), /st\.gg = ggIn\(M\.gg\)/);
  const eng = read('app/js/engine.js'); assert.ok(eng.trimEnd().endsWith('installSp(Engine);'));
});

// ── 4) 호가 기록
test('4) 매수 직후 진단 호가: 산 직후 호가 → 거래 sp(📏) → 없음 · 그리드가 바로 적음', () => {
  fresh();
  const T0 = NOW - DAY, mk = (pid, o = {}) => ({ pid, market: 'KRW-G', name: 'G', mode: 'dry', via: 'grid', entry: 100, pct: -0.1, opened: new Date(T0).toISOString(), at: new Date(T0 + 600e3).toISOString(), ...o });
  const v = { r: { a: { t: T0, d: [-0.1, -0.2, -0.3], u: [0.1, 0.2, 0.3], s: 0, spr: 0.05 }, b: { t: T0, d: [-0.1, -0.4, -0.5], u: [0, 0.1, 0.1], s: 0 }, c: { t: T0, d: [0, 0, 0], u: [0, 0, 0], s: 0 } } };
  const s = ED.edSum({ trades: [mk('a', { sp: 0.3 }), mk('b', { sp: 0.2 }), mk('c')], cfg: { mode: 'dry' }, now: NOW, v, gl: [] });
  const sp = Object.fromEntries(s.groups.sp.map(g => [g.k, g.n]));
  assert.deepEqual(sp, { '0.1% 아래': 1, '0.1~0.25%': 1, [ED.SP_NONE]: 1 });
  const seen = new Set();
  assert.equal(ED.edSprPut('p9', T0, 0.123, { dep: [5e6, 3e6], e0: 101, eng: { __edSpSeen: seen } }), true);
  const r = ED.edLoad().r.p9; assert.equal(r.spr, 0.123); assert.deepEqual(r.dep, [5e6, 3e6]); assert.equal(r.e0, 101); assert.ok(seen.has('p9'));
  assert.equal(ED.edSprPut('p8', T0, NaN), false);
});
test('2) 그림자 출신 줄(k o): 💪(j)·🚪(u) 줄이 서로 합쳐지지 않음', () => {
  const a = { m: 'KRW-X', at: NOW, px: 1, rt: 0.2, k: 'o', s: 1, o: 'j' }, b = { ...a, at: NOW + 1, o: 'u' }, c = { ...a, at: NOW + 2 };
  const M = G.sgMerge([a], [b, c]); assert.equal(M.n, 1); assert.deepEqual(M.rows.map(r => r.o), ['j', 'u']);
});
