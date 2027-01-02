// 👥 v228.89 ⚙ 지금 실제 방식 표 · 회색 칸 · ☁️ 저장 줄 = 저장 diff
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const C = await import('../../app/js/crewnow.js');
const U = await import('../../app/js/settingsui.js');
const { STF } = await import('../../app/js/stf.js');
const { AH } = await import('../../app/js/acehk.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const D = S.DEFAULT_SETTINGS;
const NOW = Date.parse('2026-12-27T03:00:00Z');
const row = (rs, k) => rs.find(r => r.k === k);
const cfg0 = () => ({ ...structuredClone(S.settings()), mixTpl: 'off' }); // 💸 v228.213 여기는 예전 Haiku 해석 길 확인

test('👥 17명 · 이름·어디서 · 기본 설정이면 1층 Haiku 보통 · 민재·재윤·헌재 코드 · 승우 섞어 쓰기', () => {
  mem.clear();
  const rs = C.crewRows(cfg0(), C.crewState(null, NOW));
  assert.deepEqual(rs.map(r => r.name), ['시완', '기찬', '민재', '재윤', '영민', '헌재', '강혁', '동헌', '다인', '지훈', '하준', '태오', '서진', '민호', '승우', '수빈', '유진', '도윤']); // 🛡 v228.279 블리츠가드
  for (const k of ['NOVA', 'VIBE', 'BULL', 'BEAR']) assert.equal(row(rs, k).how, 'Haiku 보통', k);
  for (const k of ['AGGR', 'NEUT', 'CONS']) assert.equal(row(rs, k).how, 'Haiku 보통 (늦으면 코드)', k);
  for (const k of ['TARO', 'DIANA', 'LEVI']) assert.match(row(rs, k).how, /^코드/, k);
  assert.match(row(rs, 'ACE').how, /Haiku 중간/);
  assert.equal(row(rs, 'SIM').how, '코드 (시뮬) · 💪 강한 코인 (연습만)'); assert.equal(row(rs, 'TAPE').how, '코드');
  assert.match(row(rs, 'WATCH').where, /^다른 일/); assert.match(row(rs, 'CHIEF').where, /^다른 일/); assert.match(row(rs, 'DESK').where, /^다른 일/);
  assert.ok(row(rs, 'ACE').buy && row(rs, 'BULL').buy && !row(rs, 'WATCH').buy);
  for (const r of rs) assert.doesNotMatch(r.how + r.where, /성안/);
  const h = C.crewHtml(cfg0(), C.crewState(null, NOW));
  assert.match(h, /👥 지금 실제 방식/); assert.equal((h.match(/<tr data-k=/g) || []).length, 18);
});

test('👥 설정·상태를 바꾸면 줄이 따라감 (손으로 적은 표 아님)', () => {
  mem.clear();
  // ↩ 1층 묶음 쉼 → 깊게로 쉬는 중
  S.save(STF.st, { at: NOW - 9e8, med: NOW - 9e8, dbt: { ph: 'rest', until: NOW + 86400e3 } });
  let rs = C.crewRows(cfg0(), C.crewState(null, NOW));
  assert.match(row(rs, 'BULL').how, /^Haiku 깊게 \(↩ 깊게로 쉬는 중 ~\d\d\/\d\d\)$/);
  assert.equal(row(rs, 'NOVA').how, 'Haiku 보통', '쉬는 묶음만');
  // 🤝 민재 해석 실전 · 재윤 쉼
  S.save('mixaSt', { TARO: { ph: 'live', at: NOW - 1e6 }, DIANA: { ph: 'rest', until: NOW + 86400e3 } });
  rs = C.crewRows(cfg0(), C.crewState(null, NOW));
  assert.equal(row(rs, 'TARO').how, '코드+Haiku 깊게 해석');
  assert.match(row(rs, 'DIANA').how, /^코드 \(해석 쉼 ~/);
  assert.equal(C.crewRows({ ...cfg0(), mixA: 'shadow' }, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, '코드 (Haiku 해석은 연습만)');
  assert.equal(C.crewRows({ ...cfg0(), mixA: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, '코드');
  // 👔 승우 쉼 → 승우 모델 점수별 깊이
  S.save(AH.st, { ph: 'rest', until: NOW + 86400e3 });
  rs = C.crewRows(cfg0(), C.crewState(null, NOW));
  assert.match(row(rs, 'ACE').how, new RegExp(`^${C.modelKo(D.agentModels.ACE)} 점수별 깊이 \\(↩ 쉬는 중 ~`));
  assert.match(C.crewRows({ ...cfg0(), aceHk: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'ACE').how, /점수별 깊이$/);
  // 🧠 1층 모델 끔 → 기찬·영민 칸 모델 · 토론은 그래도 Haiku · 코드 직원도 끄면 재윤·헌재 AI
  const off = { ...cfg0(), stfPlan: 'off', agentModels: { ...D.agentModels, NOVA: D.agentModels.TARO } };
  rs = C.crewRows(off, C.crewState(null, NOW));
  assert.equal(row(rs, 'NOVA').how, `${C.modelKo(D.agentModels.TARO)} (AI)`);
  assert.equal(row(rs, 'BULL').how, 'Haiku 보통');
  assert.match(row(rs, 'DIANA').how, /^코드/, '코드 직원 켬');
  assert.match(C.crewRows({ ...off, codeCrew: false }, C.crewState(null, NOW)).find(r => r.k === 'DIANA').how, /\(AI\)$/);
  // 🛡 리스크: 팀 끔 · 위원회 꺼진 옛 길
  assert.match(C.crewRows({ ...cfg0(), riskTeam: false }, C.crewState(null, NOW)).find(r => r.k === 'CONS').how, /안 부름/);
  assert.equal(C.crewRows({ ...off, riskHaiku: false }, C.crewState(null, NOW)).find(r => r.k === 'CONS').how, '코드');
  assert.match(C.crewRows({ ...off, riskHaiku: false, codeCrew: false }, C.crewState(null, NOW)).find(r => r.k === 'CONS').how, /옛 AI 길/);
  // 📝 다인: 그림자 → 실전 Haiku → AI 계획
  assert.equal(row(rs, 'INSP').how, '코드 (Haiku 계획은 그림자)');
  S.save('dainHkSt', { ph: 'promoted' });
  assert.match(C.crewRows(cfg0(), C.crewState(null, NOW)).find(r => r.k === 'INSP').how, /^Haiku 깊게 계획/);
  assert.match(C.crewRows({ ...cfg0(), dainAi: true }, C.crewState(null, NOW)).find(r => r.k === 'INSP').how, /계획 \(AI\)$/);
  // 지훈 매도 회의 · 유진 · 수빈
  assert.equal(C.crewRows({ ...cfg0(), sellMeet: false }, C.crewState(null, NOW)).find(r => r.k === 'WATCH').how, '코드 감시');
  assert.equal(C.crewRows({ ...cfg0(), deskMode: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'DESK').how, '꺼짐');
  assert.equal(C.crewRows({ ...cfg0(), chiefReport: false, research: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'CHIEF').how, '꺼짐');
});

test('👥 ☁️ 서버 보기: 서버 상태(sf·mx·ah·dh)로 · 이 폰 저장값은 안 봄', () => {
  mem.clear();
  S.save(AH.st, { ph: 'rest', until: NOW + 86400e3 }); // 이 폰 값 (무시)
  const sv = { sf: { rest: { risk: NOW + 3600e3 } }, mx: { m: 'auto', s: { L: { p: 'live' } } }, ah: { ph: 'on' }, dh: { p: 'rest', u: NOW + 3600e3 } };
  const rs = C.crewRows(cfg0(), C.crewState(sv, NOW));
  assert.match(row(rs, 'AGGR').how, /↩ 깊게로 쉬는 중/);
  assert.equal(row(rs, 'BULL').how, 'Haiku 보통');
  assert.equal(row(rs, 'LEVI').how, '코드+Haiku 깊게 해석');
  assert.match(row(rs, 'ACE').how, /Haiku 중간/, '서버는 쉼 아님');
  assert.match(row(rs, 'INSP').how, /Haiku 계획 쉼/);
  // 지난 쉼은 쉼 아님
  assert.equal(C.crewRows(cfg0(), C.crewState({ sf: { rest: { dbt: NOW - 1 } } }, NOW)).find(r => r.k === 'BULL').how, 'Haiku 보통');
});

test('🩶 지금 매수 회의에 안 쓰는 모델 칸 (agents.js 길과 같은 판정)', () => {
  mem.clear();
  const c = cfg0(), stfV = Object.fromEntries(['NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS'].map(k => ['am-' + k, 'stf']));
  let u = C.selUse(c, { ...stfV, 'am-ACE': 'hk' });
  assert.deepEqual(Object.keys(u).sort(), ['am-ZEN', 'model'], '1층 칸·승우 칸은 켬/끔 칸이라 늘 씀');
  for (const x of Object.values(u)) assert.equal(x.why, '지금 매수 회의엔 안 씀');
  assert.equal(u.model.other, '옛 길·점검 일에만');
  // 1층 모델 끔: 토론·리스크 칸 모델은 회색 · 기찬·영민·민재는 씀
  const off = { ...c, stfPlan: 'off' }, vals = Object.fromEntries(Object.keys(stfV).map(k => [k, D.agentModels[k.slice(3)]]));
  u = C.selUse(off, vals);
  for (const n of ['am-BULL', 'am-BEAR', 'am-AGGR', 'am-NEUT', 'am-CONS', 'am-DIANA', 'am-LEVI']) assert.ok(u[n], n);
  for (const n of ['am-NOVA', 'am-VIBE', 'am-TARO', 'am-ACE']) assert.ok(!u[n], n);
  assert.match(u['am-AGGR'].other, /옛 길에만/); assert.match(u['am-DIANA'].other, /코드 직원 끌 때만/);
  // 코드 직원 끔: 기본 모델 · 재윤·헌재 씀 · 다인 AI 계획 켬: 다인 모델 씀 · Haiku 계획 칸 회색
  u = C.selUse({ ...off, codeCrew: false, dainAi: true }, vals);
  for (const n of ['model', 'am-DIANA', 'am-LEVI', 'am-ZEN']) assert.ok(!u[n], n);
  assert.ok(u.dainHk && u['am-BULL']);
  // 회색 칸의 이유 글: 한 줄 · 짧게
  for (const x of Object.values(C.selUse(off, vals))) assert.ok(`${x.why} · ${x.other}`.length <= 40);
});

test('🐞 저장 줄 = 저장 diff (☁️ 서버 보기: "저장 안 한 변경 1개" + "바뀐 칸이 없어요" 재현)', () => {
  const skip = new Set(['claudeKey', 'relayIP', 'relayKey', 'srvMode']);
  const srv = { maxOpen: 3, dailyLossPct: 3, schedule: { always: false } };
  const base = structuredClone(srv); // 채운 직후 화면 → 설정
  // 대표님이 한 칸 고침 → 저장 줄 1 = 보낼 칸 1
  const edit = { ...base, maxOpen: 4 };
  assert.deepEqual(U.patchOf(edit, srv, base, skip), { maxOpen: 4 });
  // 예전: 서버 저장 성공 뒤 화면을 다시 안 채움 → 화면 칸 비교(저장 전 화면과)는 1 그대로 · 다시 저장하면 보낼 칸 0 ('바뀐 칸이 없어요')
  const srv2 = { ...srv, maxOpen: 4 };
  const formSnapOld = { maxOpen: '3' }, formNow = { maxOpen: '4' };
  assert.equal(Object.keys(formNow).filter(n => formSnapOld[n] !== formNow[n]).length, 1, '예전 저장 줄');
  assert.deepEqual(U.patchOf(edit, srv2, base, skip), {}, '저장 diff 는 0');
  // 지금: 저장 줄도 같은 diff → 0
  assert.equal(Object.keys(U.patchOf(edit, srv2, edit, skip)).length, 0);
  // 서버 값과 모양만 다른 칸(대표님이 안 고침)은 바뀜 아님 · 키는 안 보냄
  const srvOdd = { ...srv, deskMaxOpen: '10' }, b2 = { ...base, deskMaxOpen: 10, claudeKey: 'k' };
  assert.deepEqual(U.patchOf({ ...b2 }, srvOdd, b2, skip), {});
  assert.deepEqual(U.patchOf({ ...b2, claudeKey: 'k2' }, srvOdd, b2, skip), {});
  // main.js 연결: 저장 줄 pending = srvPending (같은 srvPatchOf) · 서버 저장 뒤(성공·바뀐 칸 없음) 늘 다시 채움
  const main = read('app/js/main.js');
  assert.match(main, /pending: \(\) => \{ try \{ return srvPending\(\); \} catch \{ return null; \} \}/);
  assert.match(main, /function srvPending\(\) \{ if \(!viewer\?\.on \|\| !srvCfg\) return null; return srvN\(srvPatchOf\(formToCfg\(\$\('#settings'\), srvMerged\(\)\)\.c\)\); \}/);
  const sv = main.slice(main.indexOf('async function srvSaveSettings'), main.indexOf('function srvDesk'));
  assert.match(sv, /const base = srvCfg, patch = srvPatchOf\(c\);/);
  assert.match(sv, /if \(!srvN\(patch\)\) \{ srvFill\(\);/);
  assert.match(sv, /if \(r\?\.ok\) \{[^\n]*srvFill\(\);/);
  // 저장 줄 · 탭 돌아올 때 dirty() 둘 다 같은 수
  const ui = read('app/js/settingsui.js');
  assert.match(ui, /const dirty = dirtyNow\(\);/); assert.match(ui, /dirty\(\) \{ return dirtyNow\(\); \}/);
  // onsubmit 과 저장 줄이 같은 칸 → 설정 변환 (formToCfg 하나)
  assert.match(main, /const f = ev\.target, \{ c, numKept \} = formToCfg\(f, viewer\?\.on && srvCfg \? srvMerged\(\) : null\);/);
});

test('👥 ⚙ 글: 없어진 직원 이름 안 보임 · 코드 직원 설명 · 추천 글 · 서버 칸 · sw · README', () => {
  const html = read('app/index.html');
  const form = html.slice(html.indexOf('<form id="settings"'), html.indexOf('</form>', html.indexOf('<form id="settings"')));
  assert.doesNotMatch(form, /성안/);
  assert.doesNotMatch(form, /추천: 차트·토론은 Sonnet/);
  assert.match(form, /<select name="codeCrew"><option value="true">켬: [^<]*태오·서진·민호는 매수 회의에선 Haiku 위원회/);
  for (const [n, [, l, h]] of Object.entries(U.FIELDS)) assert.doesNotMatch(l + h, /성안/, n);
  assert.match(read('app/js/srvhost.js'), /dh: \(\(\) => \{ try \{ return dhSlim\(now\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.dh = dhIn\(M\.dh\) \|\| undefined;/);
  assert.match(read('app/sw.js'), /'js\/crewnow\.js'/);
  const rd = read('app/README.md');
  assert.ok(rd.indexOf('\n## v228.91 ⚙ 설정: 직원별 지금 실제 방식') >= 0);
});

test('📝 다인 Haiku 계획 서버 칸: 그림자면 없음 · 작게', async () => {
  mem.clear();
  const H = C;
  assert.equal(H.dhSlim(NOW, {}), null, '🔧 v228.92 그림자 = null (빈 칸이면 폰이 옛 값을 계속 씀)');
  const r = H.dhSlim(NOW, { ph: 'rest', until: NOW + 1e6 });
  assert.deepEqual(r, { p: 'rest', u: NOW + 1e6 }); assert.ok(JSON.stringify(r).length < 40);
  assert.deepEqual(H.dhIn(r), r); assert.equal(H.dhIn({ p: 'x' }), null); assert.deepEqual(H.dhIn({ p: 'promoted' }), { p: 'promoted' });
});

test('🐞 리뷰 고침: 민재 승격 · 승우 쉼 끝 시각 · 하준 그림자 · 서버 보기 탭 채우기·되돌릴 모델·deskLoose 수', () => {
  mem.clear();
  const off = { ...cfg0(), stfPlan: 'off', style: 'scalp' };
  // 📈 민재: 1층 모델 끔 · 승격 전 = AI · 승격(⚙ 켬 · ⚡스캘핑) = 코드 (🤝 해석 상태 따라)
  assert.equal(C.crewRows(off, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, `${C.modelKo(off.agentModels.TARO && !['hk', 'stf'].includes(off.agentModels.TARO) ? off.agentModels.TARO : D.agentModels.TARO)} (AI)`);
  S.save('taroPromo', { on: true, since: NOW - 1e6 });
  assert.match(C.crewRows(off, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, /^코드/);
  assert.match(C.crewRows({ ...off, taroPromote: false }, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, /\(AI\)$/);
  assert.match(C.crewRows({ ...off, style: 'swing' }, C.crewState(null, NOW)).find(r => r.k === 'TARO').how, /\(AI\)$/);
  assert.equal(C.tpSlim(), 1);
  // ☁️ 서버 보기: 서버 값 tp (이 폰 승격 무시)
  assert.match(C.crewRows(off, C.crewState({}, NOW)).find(r => r.k === 'TARO').how, /\(AI\)$/);
  assert.match(C.crewRows(off, C.crewState({ tp: 1 }, NOW)).find(r => r.k === 'TARO').how, /^코드/);
  mem.clear(); assert.equal(C.tpSlim(), 0, '🔧 v228.92 승격 아님 = 0');
  // 👔 승우: 서버 값 rest 인데 끝 시각 없음 = 쉼 아님 (ahRest 와 같음)
  assert.equal(C.crewState({ ah: { ph: 'rest' } }, NOW).ah.rest, false);
  assert.equal(C.crewState({ ah: { ph: 'rest', until: NOW + 1 } }, NOW).ah.rest, true);
  // 🔥 하준: 그림자 = 기록만
  assert.match(C.crewRows({ ...cfg0(), huntMode: 'shadow' }, C.crewState(null, NOW)).find(r => r.k === 'TAPE').where, /급등 사냥 \(기록만\)$/);
  assert.doesNotMatch(C.crewRows({ ...cfg0(), huntMode: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'TAPE').where, /급등/);
  // main.js: 서버 보기면 탭 열 때 서버 설정으로 채움 · 되돌릴 모델은 base · deskLooseAt 안 셈 · 서버 → 폰 tp
  const main = read('app/js/main.js');
  assert.match(main, /if \(name === 'settings'\) \{ if \(sui\?\.dirty\?\.\(\)\) sui\.refresh\(\); else if \(viewOnNow\(\)\) srvFill\(\); else fillForm\(\); \}/);
  assert.match(main, /c\.agentModels = Object\.fromEntries\(AM\.map\(a => \[a, \['hk', 'stf'\]\.includes\(f\.elements\['am-' \+ a\]\.value\) \? \(B\.agentModels/);
  assert.match(main, /const stored = a => \{ const v = amSaved\(\)\?\.\[a\];/);
  assert.match(main, /const srvN = p => Object\.keys\(p\)\.filter\(k => k !== 'deskLooseAt'\)\.length;/);
  assert.match(main, /tp: st\.tp(, sk: st\.sk)?(, lm: st\.lm)? \} : null\)/);
  assert.match(read('app/js/srvhost.js'), /tp: \(\(\) => \{ try \{ return tpSlim\(\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.tp = M\.tp === 1 \? 1 : undefined;/);
});

test('💪 v228.93 강한 코인 AI 자리 · 유진 완화: 끔이면 안 보임 · 켬이면 실전 · 자동은 서버/이 기기 단계', () => {
  mem.clear();
  const c = cfg0();
  let rs = C.crewRows({ ...c, strongPick: 'off', deskStrong: 'off' }, C.crewState(null, NOW));
  assert.equal(row(rs, 'SIM').how, '코드 (시뮬)'); assert.ok(!/💪/.test(row(rs, 'DESK').how));
  rs = C.crewRows({ ...c, strongPick: 'on', deskStrong: 'on' }, C.crewState(null, NOW));
  assert.equal(row(rs, 'SIM').how, '코드 (시뮬) · 💪 강한 코인'); assert.match(row(rs, 'DESK').how, / · 💪 강한 코인$/);
  rs = C.crewRows({ ...c, strongPick: 'auto', deskStrong: 'auto' }, C.crewState({ sk: { B: { ph: 'live' }, D: { ph: 'shadow' } } }, NOW));
  assert.equal(row(rs, 'SIM').how, '코드 (시뮬) · 💪 강한 코인'); assert.match(row(rs, 'DESK').how, /💪 강한 코인 \(연습만\)$/);
  S.save('sgDeskSt', { ph: 'live' });
  rs = C.crewRows({ ...c, deskStrong: 'auto', deskMode: 'on' }, C.crewState(null, NOW));
  assert.equal(row(rs, 'DESK').how, '코드 · 💪 강한 코인');
  assert.equal(C.crewRows({ ...c, deskMode: 'off' }, C.crewState(null, NOW)).find(r => r.k === 'DESK').how, '꺼짐');
  assert.match(read('app/js/main.js'), /tp: st\.tp, sk: st\.sk(, lm: st\.lm)? \} : null\)\)/);
});

test('📐 v228.96 재윤·헌재·하준 학습 공식: 실전이면 표에 · 확인 중이면 연습만 · 끔·기본이면 안 적음 · 서버 보기는 st.lm', () => {
  const L = { DIANA: { step: 'kept' }, LEVI: { step: 'cand' }, TAPE: { step: 'off' } };
  S.save('learnMoreSt', L);
  const cfg = { ...cfg0(), learnMore: 'auto' }, rs = C.crewRows(cfg, C.crewState(null, NOW));
  assert.match(row(rs, 'DIANA').how, /📐 학습 공식$/); assert.match(row(rs, 'LEVI').how, /📐 학습 공식 \(연습만\)$/); assert.equal(row(rs, 'TAPE').how, '코드');
  const off = C.crewRows({ ...cfg, learnMore: 'off' }, C.crewState(null, NOW));
  for (const k of ['DIANA', 'LEVI', 'TAPE']) assert.doesNotMatch(row(off, k).how, /📐/);
  S.save('learnMoreSt', {});
  const sv = C.crewRows(cfg, C.crewState({ lm: { D: [0, 1, null, null, null, 0, 0, 0], L: [0, 1, null, null, null, 0, 0, 0], K: [3, 1, null, null, null, 0, 0, 0.5] } }, NOW));
  assert.equal(row(sv, 'TAPE').how, '코드 · 📐 학습 공식'); assert.doesNotMatch(row(sv, 'DIANA').how, /📐/);
});
