// 📁 v181: ⚙ 설정 · 📒 기록 탭은 다른 탭에 갔다 오면 (또는 앱을 켜면) 전부 접힘 · 저장 안 한 설정 값은 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const main = read('app/js/main.js'), own = read('app/js/owner.js'), sui = read('app/js/settingsui.js');

// main.js 의 showTab 을 떼어 가짜 화면으로 돌림
function tabHarness(start = 'office') {
  const src = main.match(/function showTab\(name\) \{[\s\S]*?\n\}/)[0];
  const names = ['office', 'trade', 'chart', 'record', 'settings'];
  const tabs = names.map(n => ({ id: 'tab-' + n, on: n === start, classList: { toggle(c, v) { if (c === 'on') this.o.on = v; } } }));
  for (const t of tabs) t.classList.o = t;
  const document = {
    querySelector: s => (s === '.tab.on' ? tabs.find(t => t.on) || null : null),
    querySelectorAll: s => (s === '.tab' ? tabs : []),
  };
  const calls = [];
  const owner = { collapseAll: () => calls.push('rec-fold') };
  const sui = { collapse: () => calls.push('set-fold'), dirty: () => 1, refresh: () => calls.push('set-refresh') };
  const fn = new Function('document', 'owner', 'sui', 'renderRecord', 'fillForm', 'renderTrade', 'renderChart', 'engine', `${src}; return showTab;`);
  const showTab = fn(document, owner, sui, () => calls.push('rec-render'), () => calls.push('fill'), () => {}, () => {}, {});
  return { showTab, calls };
}

test('📁 탭에 들어올 때만 접음 · 같은 탭 다시 열기(다시 그리기)는 그대로', () => {
  const h = tabHarness();
  h.showTab('record');
  assert.deepEqual(h.calls, ['rec-fold', 'rec-render']);
  h.calls.length = 0; h.showTab('record'); // 이미 기록 탭 → 접지 않음
  assert.deepEqual(h.calls, ['rec-render']);
  h.calls.length = 0; h.showTab('settings');
  assert.deepEqual(h.calls, ['set-fold', 'set-refresh']); // 저장 안 한 변경 있음 → 지우지 않고 상태 줄만
  h.calls.length = 0; h.showTab('settings');
  assert.deepEqual(h.calls, ['set-refresh']);
  h.calls.length = 0; h.showTab('office'); h.showTab('settings');
  assert.deepEqual(h.calls, ['set-fold', 'set-refresh']);
});

test('📁 접기는 renderRecord · fillForm 보다 먼저 (다시 그린 뒤 열린 채로 남지 않게)', () => {
  const src = main.match(/function showTab\(name\) \{[\s\S]*?\n\}/)[0];
  assert.match(src, /const prev = document\.querySelector\('\.tab\.on'\)\?\.id\?\.slice\(4\)/);
  assert.ok(src.indexOf('collapseAll') < src.indexOf('renderRecord()'));
  assert.ok(src.indexOf('sui?.collapse?.()') < src.indexOf('fillForm()'));
  assert.ok(src.indexOf('const prev') < src.indexOf("classList.toggle('on'"));
});

test('📂 기록 카드 열림은 폰에 저장 안 함 · 예전 pt.fold 지움 · collapseAll 내보냄', () => {
  assert.doesNotMatch(own, /S\.save\(FOLD_KEY/);
  assert.doesNotMatch(own, /S\.load\(FOLD_KEY/);
  assert.match(own, /S\.remove\(FOLD_KEY\)/);
  assert.match(own, /const collapseAll = \(\) => \{\s*F = \{\}; applyFold\(\);/);
  assert.match(own, /all\.textContent = '📂 모두 펼치기'/);
  assert.match(own, /return \{ tick, needs, go, applyFold, refreshChips, collapseAll(, openOnly)? \}/); // 📋 v183 openOnly (D-n 칩)
});

test('⚙ 묶음 열림은 이 탭 안에서만 · 처음엔 전부 접힘 · 들어올 때 찾기·바뀐 것만 풀고 값은 그대로', () => {
  assert.doesNotMatch(sui, /localStorage\.setItem\(OPEN_KEY/);
  assert.match(sui, /localStorage\.removeItem\(OPEN_KEY\)/);
  assert.match(sui, /G\[g\.id\]\.d\.open = mem\[g\.id\] === 1/);
  assert.doesNotMatch(sui, /g\.id === 'base';/); // 예전: 🧭 기본 묶음은 처음부터 열림
  const col = sui.match(/collapse\(\) \{[\s\S]*?\n {4}\},/)[0];
  assert.match(col, /mem = \{\}; query = ''; onlyChanged = false;/);
  assert.match(col, /d\.open = false/);
  assert.doesNotMatch(col, /\.value = (?!'')/); // 설정 칸 값은 안 건드림 (찾기 칸만 비움)
  assert.match(sui, /g\.id === 'conn' && missing\(\) \? '🔑 키 필요'/);
});

test('📦 서비스 워커 pt-v198 · README v181 절', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.291';$/m);
  const md = read('app/README.md');
  assert.match(md, /## 📁 v181 탭 다시 열면 전부 접힘/);
  assert.match(md, /저장 안 한 값은 그대로/);
  assert.ok(md.indexOf('## 📁 v181') < md.indexOf('## 💽 v180 큰 저장소'));
});
