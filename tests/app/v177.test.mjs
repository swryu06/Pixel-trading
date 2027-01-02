// ⚙ v177 설정 화면 정리: 모든 설정 칸이 묶음 하나에 정확히 들어가고, 기본값은 store.js DEFAULT_SETTINGS 에서 옴
//  (화면 옮기기 · 저장 왕복은 tests/app/e2e-settings.cjs 가 실제 브라우저로 확인)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/settingsui.js');
const { MACRO_2027 } = await import('../../app/js/macro.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const html = read('app/index.html');
const formHtml = html.slice(html.indexOf('<form id="settings"'), html.indexOf('</form>', html.indexOf('<form id="settings"')));
const formNames = [...new Set([...formHtml.matchAll(/\bname="([^"]+)"/g)].map(m => m[1]))];
const D = S.DEFAULT_SETTINGS;

test('⚙ v177: index.html 설정 칸 전부가 묶음 하나에 정확히 (빠진 칸 · 없는 칸 · 모르는 묶음 없음)', () => {
  assert.ok(formNames.length >= 130, '칸 ' + formNames.length);
  const gids = new Set(U.GROUPS.map(g => g.id));
  assert.deepEqual([...gids], ['main', 'conn', 'base', 'safe', 'crew', 'proof', 'rules', 'tg', 'backup']); // ✈️ v216 텔레그램 알림 묶음
  const missing = formNames.filter(n => !U.FIELDS[n]);
  assert.deepEqual(missing, [], '묶음 없는 칸');
  const extra = Object.keys(U.FIELDS).filter(n => !formNames.includes(n));
  assert.deepEqual(extra, [], 'index.html 에 없는 칸');
  for (const [n, [g, label, hint]] of Object.entries(U.FIELDS)) {
    assert.ok(gids.has(g) && g !== 'backup', n + ' 묶음 ' + g);
    assert.ok(label && label.length <= 24, n + ' 짧은 이름 ' + label);
    assert.ok(typeof hint === 'string' && hint.length <= 40 && !/\n/.test(hint), n + ' 회색 한 줄');
  }
  // 묶음마다 칸이 있고, 키·서버는 🔑 · 자동 증명 장치는 🧪
  for (const g of ['conn', 'base', 'safe', 'crew', 'proof', 'rules']) assert.ok(Object.values(U.FIELDS).some(v => v[0] === g), g);
  for (const n of ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'relayKey']) assert.equal(U.FIELDS[n][0], 'conn');
  for (const n of ['mode', 'capitalKRW', 'maxOpen', 'style', 'wdS', 'always', 'aiDailyBudgetKRW']) assert.equal(U.FIELDS[n][0], 'base', n);
  for (const n of ['riskPerTradePct', 'breakerHardStop', 'btcGuard', 'macroOn', 'macroList', 'dailyLossPct']) assert.equal(U.FIELDS[n][0], 'safe', n);
  for (const n of ['model', 'am-ACE', 'codeCrew', 'riskTeam', 'debateRounds', 'inspectPanel', 'reviewTalkCap']) assert.equal(U.FIELDS[n][0], 'crew', n);
  for (const n of ['grayZone', 'burstOnce', 'simLow', 'scene2', 'simPick', 'makerBuy', 'hourGate', 'kimpLever', 'feeLearn', 'combo15', 'passBrake', 'scoreLearn', 'rankGate', 'aceCode', 'rescueBuy', 'themeLane']) assert.equal(U.FIELDS[n][0], 'proof', n);
  for (const n of ['limitBuy', 'splitBuy', 'targetLock', 'fastStop']) assert.equal(U.FIELDS[n][0], 'rules', n);
  // auto/shadow/off 칸은 (다인 감사 빼고) 모두 🧪
  const tri = [...formHtml.matchAll(/<select name="([^"]+)"><option value="auto">/g)].map(m => m[1]);
  assert.ok(tri.length >= 13, 'auto 칸 ' + tri.length);
  for (const n of tri) if (n !== 'inspectPanel' && n !== 'stockLockMode') assert.equal(U.FIELDS[n][0], 'proof', n); // 📈 v228.173 stockLockMode (auto/manual · 증명 장치 아님 · 📈 주식 묶음)
});

test('⚙ v177: 기본값은 모두 store.js DEFAULT_SETTINGS 에서 (화면 값 모양 · main.js fillForm 과 같은 변환)', () => {
  const NODIFF = ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayIP', 'relayKey', 'tgToken', 'tgChat']; // ✈️ v216
  for (const n of formNames) {
    const d = U.formDefault(n);
    if (NODIFF.includes(n)) { assert.equal(d, null, n); continue; }
    assert.notEqual(d, null, n + ' 기본값 없음');
    // 그 칸의 선택지 안에 기본값이 있어야 함 (select)
    const sel = formHtml.match(new RegExp(`<select name="${n}">(.*?)</select>`));
    if (sel) assert.ok(sel[1].includes(`value="${d}"`), `${n} 기본값 ${d} 가 선택지에 없음`);
  }
  // 직접 DEFAULT_SETTINGS 에서
  for (const n of formNames) if (n in D && typeof D[n] !== 'object' && !NODIFF.includes(n) && n !== 'macroList' && n !== 'dipWait') assert.equal(U.formDefault(n), String(D[n]), n);
  assert.equal(U.formDefault('dipWait'), 'shadow', '🚀⑥ 눌림 대기 기본 = 그림자 (dipWait false + dipShadow true)'); assert.equal(U.formDefault('dipWait', { dipWait: false, dipShadow: false }), 'false'); assert.equal(U.formDefault('dipWait', { dipWait: true }), 'true');
  assert.equal(U.formDefault('am-ACE'), D.aceHk !== 'off' ? 'hk' : D.agentModels.ACE); // 👔 v228.68 승우 기본은 Haiku
  assert.equal(U.formDefault('wdS'), D.schedule.weekday[0]); assert.equal(U.formDefault('weE'), D.schedule.weekend[1]);
  assert.equal(U.formDefault('noEntryMin'), String(D.schedule.noEntryMin));
  assert.equal(U.formDefault('always'), 'false');
  assert.equal(U.formDefault('favorites'), D.favorites.join(', '));
  assert.equal(U.formDefault('wideMinEok'), String(D.wideMinKRW / 1e8));
  assert.equal(U.formDefault('macroList'), MACRO_2027);
  assert.equal(U.formDefault('maxReview'), String(D.maxReview));
  // 켬/끔 칸의 기본값은 DEFAULT_SETTINGS 의 true/false (fillForm 의 !== false · === true 둘 다 같은 값)
  for (const n of formNames) {
    const sel = formHtml.match(new RegExp(`<select name="${n}"><option value="(true|false)">`));
    if (sel && n !== 'always') assert.equal(typeof D[n], 'boolean', n + ' 기본 켬/끔이 DEFAULT_SETTINGS 에 없음');
  }
  // 다른 기본값으로 바꾸면 따라감 (하드코딩 아님)
  assert.equal(U.formDefault('maxOpen', { ...D, maxOpen: 7 }), '7');
  assert.equal(U.isChanged('maxOpen', '2'), false); assert.equal(U.isChanged('maxOpen', '3'), true);
  assert.equal(U.isChanged('riskPerTradePct', '0.70'), false);
  assert.equal(U.isChanged('claudeKey', 'sk-x'), false, '키는 바뀜 표시 안 함');
});

test('⚙ v177: main.js 연결 · 서비스 워커 · README', () => {
  const main = read('app/js/main.js');
  assert.match(main, /import \{ setupSettingsUI \} from '\.\/settingsui\.js'/);
  assert.match(main, /sui\?\.loaded\(\); \/\/ ⚙ v177 바뀜/);
  assert.equal((main.match(/sui\?\.loaded\(\)/g) || []).length, 1, 'fillForm 끝 (저장 뒤엔 fillForm 으로)');
  // 저장 뒤엔 저장된 값(범위 맞춘 값)을 다시 채움 → 화면 = 저장된 값
  const sub = main.slice(main.indexOf("$('#settings').onsubmit"), main.indexOf("$('#reset-dry').onclick"));
  assert.match(sub, /S\.saveSettings\(c\);[\s\S]*fillForm\(\); \/\/ ⚙ v177/);
  // 탭을 바꿔도 저장 안 한 변경은 지우지 않음
  assert.match(main, /if \(name === 'settings'\) \{ if \(sui\?\.dirty\?\.\(\)\) sui\.refresh\(\); else if \(viewOnNow\(\)\) srvFill\(\); else fillForm\(\); \}/); // 🐞 v228.89 서버 보기면 서버 설정으로
  // 자동 매수 상태 줄은 ⚡ 스캘핑 자동 매수도 셈
  assert.match(main, /scalp: !!engine\.scalpAuto/);
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.295';$/m); assert.match(sw, /'js\/settingsui\.js'/);
  const rd = read('app/README.md');
  assert.match(rd, /## ⚙ v177 설정 화면 정리/); assert.match(rd, /서비스 워커 `pt-v177`/);
  // 칸 이름은 그대로 (index.html 설정 칸 수 그대로)
  assert.equal(formNames.length, Object.keys(U.FIELDS).length);
});

test('⚙ v177 검사: 거래 방식 · 맡길 돈은 바뀜 수에 안 셈 · 기본값 버튼 없음 · 직원 모델 줄에도 회색 한 줄', () => {
  assert.equal(U.isChanged('mode', 'live'), false);
  assert.equal(U.isChanged('capitalKRW', '30000000'), false);
  assert.ok(U.NORESET.has('mode') && U.NORESET.has('capitalKRW'));
  assert.notEqual(U.formDefault('capitalKRW'), null, '기본값 자체는 그대로');
  assert.equal(U.isChanged('maxPositionPct', '99'), true, '다른 돈 칸은 그대로 셈 (확인 뒤 기본값)');
  for (const [n, v] of Object.entries(U.FIELDS)) if (n.startsWith('am-')) assert.match(v[2], /비용/, n);
  const src = read('app/js/settingsui.js');
  assert.match(src, /val\('mode'\) === 'live' \? \['bithumbKey', 'bithumbSecret', 'relayIP'\]/, '빗썸 키·서버는 실전일 때만 🔑 자동 열기');
  assert.match(src, /enterkeyhint="search"/);
  assert.match(src, /bar\.style\.bottom = h \+ 6 \+ 'px'/, '저장 줄 = 맨 아래 붙은 동작 줄 바로 위');
});
