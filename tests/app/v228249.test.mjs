// v228.249 🖥 PC 화면: PC 에서만 · 폰·서버 창은 그대로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PC_Q, pcWant, initPc } from '../../app/js/pc.js';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('🖥 넓은 창 + 마우스일 때만 · 서버 창·matchMedia 없음·오류는 폰 화면', () => {
  assert.equal(pcWant(q => ({ matches: q === PC_Q }), false), true);
  assert.equal(pcWant(() => ({ matches: false }), false), false);
  assert.equal(pcWant(() => ({ matches: true }), true), false);
  assert.equal(pcWant(null, false), false);
  assert.equal(pcWant(() => { throw new Error('x'); }, false), false);
  assert.match(PC_Q, /min-width:1180px.*hover:hover.*pointer:fine/);
  assert.equal(initPc({ srv: true, doc: null }), null);
});
test('🖥 pc.css 규칙은 모두 body.pc 안에서만 (폰 화면을 안 건드림)', () => {
  const css = read('app/pc.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media\([^)]*\)\{/g, '');
  const sel = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m => m[1].split(',')).map(x => x.trim()).filter(Boolean);
  assert.ok(sel.length > 30);
  for (const s of sel) assert.ok(s.startsWith('body.pc'), s);
});
test('🖥 pc.js 는 아무것도 안 불러오고 저장·주문도 없음 · main.js 는 서버 창에서 안 켬 · SW 에 있음', () => {
  const js = read('app/js/pc.js');
  assert.doesNotMatch(js, /^import|localStorage|fetch\(|engine|broker/m);
  assert.match(read('app/js/main.js'), /if \(!SRV_HOST\) import\('\.\/pc\.js'\)/);
  assert.match(read('app/sw.js'), /'pc\.css', 'js\/pc\.js'/);
});
