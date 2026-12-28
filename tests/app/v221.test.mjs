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
  const v = O3.faceVer(); assert.match(v, /^f2-[0-9a-z]+$/); assert.equal(O3.faceVer(), v);
  const src = read('app/js/office3d.js');
  assert.match(src, /\[person, faceShots, M, mesh, roundBox, rbox, capsule, sphere, bake, at, blankShot\]\.map\(String\)/, '사진 찍는 법·도우미까지 지문');
  assert.match(src, /faceKeys\(\)\.map\(k => \[k, lookOf\(k\)\]\)/, '기본 모습(lookOf)까지');
  assert.match(src, /FACE_REV = 2/);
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
  assert.match(main, /paintFace\(b, faceOf\(k, o3\)\)/);
  assert.match(main, /faceDead = false; faceTry = 0;/);
  assert.match(main, /faceTry >= 3/, '실패해도 3번까지만');
  assert.match(read('app/style.css'), /\.crew img\.face\{/);
});

test('🧑 인터넷·AI 0 · 서비스 워커 · 버전 그대로', () => {
  const f = read('app/js/faces.js');
  assert.doesNotMatch(f, /fetch\(|https?:\/\/|XMLHttpRequest|claude|anthropic/i);
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.172';$/m);
  for (const n of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (n.endsWith('.js')) assert.ok(sw.includes(`'js/${n}'`), n);
  assert.match(read('app/README.md'), /v221/);
});

// ── v221 검사 고침: 끊긴 WebGL·빈 사진은 저장 안 함 · 숨은 화면에서 안 멈춤 · 저장소 꽉 차면 얼굴부터 버림
const BGPX = sz => { const p = new Uint8Array(sz * 4); for (let i = 0; i < sz; i++) p.set([0xf3, 0xec, 0xe2, 255], i * 4); return p; };
const mkRig = ({ lostAt = -1, blank = false, evt = false } = {}) => {
  let shots = 0, lost = false, onLost = null, disposed = 0;
  const g = { RGBA: 1, UNSIGNED_BYTE: 2, isContextLost: () => lost, readPixels(x, y, w, h, f, t, out) { const p = blank ? BGPX(h) : new Uint8Array(h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256)); out.set(p.subarray(0, out.length)); } };
  const cv = { width: 0, height: 0, addEventListener: (n, f) => { if (n === 'webglcontextlost') onLost = f; }, toDataURL: () => 'data:image/jpeg;base64,' + 'Q'.repeat(2000) };
  const doc = { createElement: () => cv, hidden: false };
  const make = () => ({ setPixelRatio() {}, setSize() {}, setClearColor() {}, getContext: () => g, dispose() { disposed++; }, forceContextLoss() {},
    render() { if (shots === lostAt) { lost = true; if (evt) onLost?.({ preventDefault() {} }); } shots++; } });
  return { doc, make, stats: () => ({ shots, disposed }) };
};

test('🧑 검사 1: WebGL 이 찍는 중에 끊기면 그 사진(빈 사진)은 저장 안 하고 멈춤', async () => {
  for (const evt of [false, true]) {
    const rig = mkRig({ lostAt: 1, evt }), got = [];
    const n = await O3.faceShots(['SIM', 'NOVA', 'TARO'], { gl: { ok: true }, doc: rig.doc, make: rig.make, each: k => got.push(k) });
    assert.deepEqual(got, ['SIM'], '끊기기 전 한 장만'); assert.equal(n, 1); assert.equal(rig.stats().shots, 2, '끊긴 뒤엔 안 찍음'); assert.equal(rig.stats().disposed, 1);
  }
  const lost0 = mkRig({ lostAt: 0 }), g0 = [];
  assert.equal(await O3.faceShots(['SIM'], { gl: { ok: true }, doc: lost0.doc, make: lost0.make, each: k => g0.push(k) }), 0); assert.deepEqual(g0, []);
});

test('🧑 검사 1: 배경색뿐인 빈 사진은 저장 안 함 · 그림이 있으면 저장', async () => {
  assert.equal(O3.blankShot(BGPX(112)), true); assert.equal(O3.blankShot(new Uint8Array(0)), true);
  const half = BGPX(100); for (let i = 40; i < 70; i++) half.set([30, 20, 20, 255], i * 4); assert.equal(O3.blankShot(half), false, '머리·옷이 있으면 그림');
  const rig = mkRig({ blank: true }), got = [];
  assert.equal(await O3.faceShots(['SIM', 'NOVA'], { gl: { ok: true }, doc: rig.doc, make: rig.make, each: k => got.push(k) }), 0); assert.deepEqual(got, []);
  const ok = mkRig(), g2 = [];
  assert.equal(await O3.faceShots(['SIM', 'DESK'], { gl: { ok: true }, doc: ok.doc, make: ok.make, each: k => g2.push(k) }), 2); assert.deepEqual(g2, ['SIM', 'DESK']);
});

test('🧑 검사 6: 화면이 숨어 rAF 가 안 와도 기다리다 멈추지 않고 정리함', async () => {
  const raf = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = () => 0; // 숨은 화면: 안 옴
  try {
    const rig = mkRig(); let hidden = true;
    const t0 = Date.now();
    const n = await O3.faceShots(['SIM', 'NOVA'], { gl: { ok: true }, doc: rig.doc, make: rig.make, stop: () => hidden });
    assert.equal(n, 0); assert.ok(Date.now() - t0 < 2000); assert.equal(rig.stats().disposed, 1, 'WebGL 정리');
  } finally { globalThis.requestAnimationFrame = raf; }
});

test('🧑 검사 3·5·7: 저장소 꽉 차면 얼굴 사진부터 버림 · ⚙ 는 카드마다 안 읽음 · 카드 줄 높이 그대로', () => {
  const st = read('app/js/store.js');
  assert.match(st, /export const FACE_CACHE = 'pt-face3d';/); assert.equal(F.FACE_KEY, 'pt-face3d');
  assert.match(st, /function shrinkOne\(skip, own = null, ownLen = 0\) \{\n  if \(dropFaces\(\)\) return true;/);
  assert.match(st, /if \(c === true\) continue;/);
  const main = read('app/js/main.js');
  assert.match(main, /const o3 = o3dOn\(\);[^\n]*\n  queueFaces\(o3\);/); assert.match(main, /paintFace\(b, faceOf\(k, o3\)\)/);
  assert.match(read('app/style.css'), /\.crew img\.face\{width:42px;height:42px;/);
  assert.match(read('app/js/office3d.js'), /compileAsync/, '첫 장 셰이더 미리');
});
