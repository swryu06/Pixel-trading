// v228.282 🖥 전광판 픽셀 테마: 화면만 · 켜고 끄면 그대로 · 다른 테마 유지
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const F = await import('../../app/js/floorskin.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
test('색 바꾸기: 밝은 바탕 → 어둡게 · 어두운 글자 → 밝게 · 이미 어두운 바탕·밝은 글자·그림은 그대로', () => {
  const L = s => { const q = s.match(/\d+/g).map(Number); return (q[0] + q[1] + q[2]) / 3; }; assert.ok(L(F.darkOf([255, 253, 249, 1], 'bg')) < 60); assert.ok(L(F.darkOf([42, 35, 30, 1], 'fg')) > 130); assert.equal(F.darkOf([20, 20, 30, 1], 'bg'), null); assert.equal(F.darkOf([240, 240, 240, 1], 'fg'), null); assert.equal(F.darkOf([0, 0, 0, 0], 'bg'), null);
  assert.equal(F.darkText('padding: 3px; display: none'), null); assert.match(F.darkText('background: var(--acc); color: #fff'), /color:#14120a/); assert.ok(!F.darkText('background: url(data:image/png;base64,a#fff)')); assert.match(F.darkText('color: #222 !important'), /!important/);
});
test('켜고 끄기: 규칙이 글자 그대로 돌아옴 · :root 와 3D 는 안 건드림', () => {
  const rule = (s, t) => ({ selectorText: s, style: { cssText: t } }), R = [rule('.card', 'background: #fffdf9'), rule(':root', '--bg: #f3ece3'), rule('.a', 'color: #222'), rule('.v', 'background-color: ; border: 2px solid #eee')], cl = new Set(), doc = { documentElement: { classList: { toggle: (k, v) => (v ? cl.add(k) : cl.delete(k)) } }, querySelector: () => null, styleSheets: [{ href: 'x/style.css', cssRules: [R[0], R[1], R[3], { cssRules: [R[2]] }] }, { href: 'x/floor.css', get cssRules() { throw new Error('안 읽어야 함'); } }] }, was = R.map(r => r.style.cssText);
  F.floorTheme(true, doc); assert.ok(cl.has('fl')); assert.equal(mem.get('pt.fl'), '1'); assert.notEqual(R[0].style.cssText, was[0]); assert.notEqual(R[2].style.cssText, was[2]); assert.equal(R[1].style.cssText, was[1]); assert.equal(R[3].style.cssText, was[3]); F.floorTheme(true, doc); F.floorTheme(false, doc); assert.deepEqual(R.map(r => r.style.cssText), was); assert.equal(mem.has('pt.fl'), false); assert.ok(!cl.has('fl'));
});
test('직원: 방마다 얼굴이 있고 겹치지 않음', () => { const ks = F.ROOMS.flatMap(r => r[3]); assert.equal(new Set(ks).size, ks.length); assert.equal(ks.length, 18); for (const k of ks) assert.ok(F.LOOK[k], k); });
test('연결: 고르기 · 기본은 3D · 이 폰에만 · 설치 목록 · 꾸밈은 html.fl 안에서만 · 매매와 무관', async () => {
  const h = read('app/index.html'), m = read('app/js/main.js'), s = read('app/js/floorskin.js'), c = read('app/floor.css').replace(/\/\*[\s\S]*?\*\//g, ''); assert.match(h, /<option value="floor">/); assert.match(h, /href="floor\.css"/); assert.equal((await import('../../app/js/store.js')).DEFAULT_SETTINGS.officeSkin, '3d'); assert.match(read('app/sw.js'), /'floor\.css', 'js\/floorskin\.js'/); assert.match(m, /SRV_SKIP, 'office3d', 'officeSkin'/);
  for (const sel of c.replace(/@media[^{]*\{/g, '').split('}').map(x => x.split('{')[0].trim()).filter(Boolean)) for (const q of sel.split(',')) assert.match(q.trim(), /^(html)?\.fl|^\.flc/, q); assert.ok(!/^import/m.test(s)); assert.ok(!/fetch\(|saveSettings|broker|approve/.test(s));
});
