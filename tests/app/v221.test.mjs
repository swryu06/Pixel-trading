// 🧑 v221 직원 카드 얼굴 = 지금 3D 사무실 캐릭터 (office3d person 을 머리·어깨만 찍은 사진)
//  캐시(메모리 + 폰 저장소 · 버전 지문) · 모든 직원 · 못 켜면 픽셀 얼굴 · 시작이 안 느려짐 · 인터넷·AI 0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map();
const mkLS = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };

const F = await import('../../app/js/faces.js');
const O3 = await import('../../app/js/office3d.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const URL1 = 'data:image/jpeg;base64,' + 'A'.repeat(800), URL2 = 'data:image/jpeg;base64,' + 'B'.repeat(900);

test('🧑 캐시: 같은 버전이면 그대로 · 버전이 바뀌면(3D 모델 바뀜) 버리고 다시 찍음 · 이상한 값은 버림', () => {
  const ls = mkLS();
  assert.deepEqual(F.loadFaces('v1', ls), {}, '처음엔 빈 것');
  assert.equal(F.saveFaces('v1', { SIM: URL1, DESK: URL2, BAD: 'javascript:x', BIG: 'data:image/jpeg;base64,' + 'C'.repeat(70000) }, ls), true);
  assert.deepEqual(F.loadFaces('v1', ls), { SIM: URL1, DESK: URL2 });
  assert.deepEqual(F.loadFaces('v2', ls), {}, '버전 다르면 다시');
  ls.setItem(F.FACE_KEY, '{깨짐'); assert.deepEqual(F.loadFaces('v1', ls), {});
  assert.equal(F.FACE_KEY.startsWith('pt.'), false, '백업(pt.)에 안 들어감');
  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(F.saveFaces('v1', { SIM: URL1 }, full), false, '자리 없으면 메모리만 (안 터짐)');
  assert.deepEqual(F.missingFaces(['SIM', 'NOVA', 'DESK'], { SIM: URL1, DESK: URL2 }), ['NOVA']);
});

test('🧑 켜는 조건: ⚙ 3D 켬 + WebGL2 + 소프트웨어면 force 만 (아니면 픽셀 얼굴)', () => {
  assert.equal(F.wantFaces({ on: true, ok: true, soft: false }), true);
  assert.equal(F.wantFaces({ on: false, ok: true }), false);
  assert.equal(F.wantFaces({ on: true, ok: false }), false);
  assert.equal(F.wantFaces({ on: true, ok: true, soft: true }), false);
  assert.equal(F.wantFaces({ on: true, ok: true, soft: true, force: true }), true);
});

test('🧑 카드에 붙이기: 사진 있으면 img 보임·canvas 숨김 · 없으면 픽셀 canvas 그대로', () => {
  const img = { hidden: true, src: '', removeAttribute(a) { this[a] = ''; } }, cv = { hidden: false };
  const card = { dataset: {}, querySelector: s => (s === 'img.face' ? img : s === 'canvas' ? cv : null) };
  assert.equal(F.paintFace(card, URL1), true); assert.equal(img.src, URL1); assert.equal(img.hidden, false); assert.equal(cv.hidden, true);
  img.src = 'same'; assert.equal(F.paintFace(card, URL1), true); assert.equal(img.src, 'same', '같은 사진이면 다시 안 붙임');
  assert.equal(F.paintFace(card, ''), false); assert.equal(img.hidden, true); assert.equal(cv.hidden, false);
  assert.equal(F.paintFace(card, 'http://x/y.png'), false, '바깥 주소는 안 씀');
  assert.equal(F.paintFace({ querySelector: () => null, dataset: {} }, URL1), false);
});

test('🧑 모든 직원 카드 = office3d 모습(LOOK) · 유진·하준·수빈·다인·리스크 팀 포함', () => {
  const main = read('app/js/main.js');
  const crew = JSON.parse(main.match(/const CREW = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  for (const k of ['DESK', 'TAPE', 'CHIEF', 'INSP', 'AGGR', 'NEUT', 'CONS', 'WATCH', 'SIM', 'NOVA', 'TARO']) assert.ok(crew.includes(k), k);
  for (const k of crew) { assert.ok(O3.LOOK[k], '3D 모습 있음 ' + k); assert.equal(O3.lookOf(k), O3.LOOK[k]); }
  assert.ok(O3.lookOf('NOPE').hair, '모르는 직원도 기본 모습');
  assert.match(main, /missingFaces\(CREW, faces\)/, '카드에 없는 직원(도현 빼기)도 미리 찍어 둠');
});

test('🧑 버전 지문: 모델 코드 + LOOK → 바뀌면 다시 찍음 · 같은 실행에선 같음', () => {
  const v = O3.faceVer(); assert.match(v, /^f1-[0-9a-z]+$/); assert.equal(O3.faceVer(), v);
  const src = read('app/js/office3d.js');
  assert.match(src, /person\.toString\(\) \+ JSON\.stringify\(LOOK\)/);
  assert.match(src, /await next\(\); \/\/ 한 프레임에 한 명/, '한 프레임에 한 명');
  assert.match(src, /const c = person\(lookOf\(k\)\)/, '사무실과 같은 모델');
  assert.match(src, /forceContextLoss/, '찍고 나면 WebGL 정리');
  assert.match(src, /if \(!info\.ok \|\| \(info\.soft && !force\)\) return null;/, '못 켜면 null → 픽셀');
});

test('🧑 시작이 안 느려짐 · 못 켜면 픽셀 · ⚙ 바꾸면 다시', () => {
  const main = read('app/js/main.js');
  assert.match(main, /setTimeout\(\(\) => \(globalThis\.requestIdleCallback \? requestIdleCallback\(go/, '쉬는 틈에');
  assert.match(main, /if \(n == null\) faceDead = true;/);
  assert.match(main, /avatar\(b\.querySelector\('canvas'\), b\.dataset\.k\)/, '픽셀 얼굴은 늘 먼저 그려 둠');
  assert.match(main, /<img class="face" alt="" hidden>/);
  assert.match(main, /paintFace\(b, faceOf\(k\)\)/);
  assert.match(main, /faceDead = false; faceTry = 0;/);
  assert.match(main, /faceTry >= 3/, '실패해도 3번까지만');
  assert.match(read('app/style.css'), /\.crew img\.face\{/);
});

test('🧑 인터넷·AI 0 · 서비스 워커 · 버전 그대로', () => {
  const f = read('app/js/faces.js');
  assert.doesNotMatch(f, /fetch\(|https?:\/\/|XMLHttpRequest|claude|anthropic/i);
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v220';$/m);
  for (const n of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (n.endsWith('.js')) assert.ok(sw.includes(`'js/${n}'`), n);
  assert.match(read('app/README.md'), /v221/);
});
