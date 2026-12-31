// 🏢 v193 3D 사무실 · 🌙 자동 절전: WebGL 없이 도는 순수 도움 함수 + Office 연결 + 설정·버전
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// office.js 를 브라우저 없이 (v191zo 와 같은 가짜 DOM)
function fakeCtx() { return { save() {}, restore() {}, setTransform() {}, measureText: s => ({ width: [...String(s)].length * 5 }), set font(v) {}, fillRect() {}, fillText() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, rect() {}, clip() {} }; }
function el() {
  const kids = [], cls = new Set();
  return {
    width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, scrollHeight: 10, clientHeight: 10, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: (c, v) => ((v ?? !cls.has(c)) ? cls.add(c) : cls.delete(c)) },
    appendChild: k => { kids.push(k); return k; }, remove() {}, addEventListener() {}, querySelector: () => null, closest: () => null,
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 10, top: 20 }),
  };
}
let rafN = 0;
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => ++rafN;
globalThis.cancelAnimationFrame = () => {};
{ const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { const t = st(f, ms); t.unref?.(); return t; }; }
const OF = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');

test('🏢 좌표: 논리 ↔ 월드 왕복 · 바닥 가운데 = 0 · 모든 자리·회의 자리·걷는 길이 바닥 안', () => {
  assert.deepEqual(O3.toWorld(180, 242), [0, 0]);
  for (const [x, y] of [[0, 24], [360, 460], [52, 114], [313, 278]]) {
    const [X, Z] = O3.toWorld(x, y), [x2, y2] = O3.fromWorld(X, Z);
    assert.ok(Math.abs(x2 - x) < 1e-9 && Math.abs(y2 - y) < 1e-9);
  }
  assert.ok(Math.abs(O3.FX - 9) < 1e-9 && Math.abs(O3.FZ - 10.9) < 1e-9);
  const inside = ([x, y], m = 0.3) => { const [X, Z] = O3.toWorld(x, y); return Math.abs(X) <= O3.FX - m && Math.abs(Z) <= O3.FZ - m; };
  for (const zo of [false, true]) {
    const L = OF.layout(zo);
    for (const [k, p] of Object.entries(L.seats)) assert.ok(inside(p), `${k} 자리`);
    for (const [k, p] of Object.entries(L.meet)) assert.ok(inside(p), `${k} 회의 자리`);
  }
  const o = new OF.Office(el(), el());
  o.sellMeeting(true); for (const p of Object.values(o.people)) for (const q of p.path) assert.ok(inside(q, 0.2), '매도 회의 길');
  o.gather([], ['BULL', 'BEAR', 'ZEN']); for (const p of Object.values(o.people)) for (const q of p.path) assert.ok(inside(q, 0.2), '회의 길');
  // 방 이름도 바닥 안
  for (const [, x, y] of O3.ZONES) assert.ok(inside([x, y], 0));
});

test('🏢 이름표 겹침 풀기: 몰려 있어도 서로 안 겹침 · 틀 안 · 같은 입력이면 같은 결과 · 혼자면 가운데 위', () => {
  const one = O3.pillLayout([{ k: 'A', x: 100, y: 80, w: 40, h: 12 }], 300, 200);
  assert.deepEqual([one[0].left, one[0].top], [80, 68]);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const items = Array.from({ length: 17 }, (_, i) => ({ k: 'K' + i, x: 120 + r() * 120, y: 90 + r() * 80, w: 34 + r() * 20, h: 12 }));
  const a = O3.pillLayout(items, 370, 330), b = O3.pillLayout(items, 370, 330);
  assert.deepEqual(a, b, '같은 결과 (프레임마다 안 흔들림)');
  for (let i = 0; i < a.length; i++) {
    assert.ok(a[i].left >= 3 - 1e-6 && a[i].left + a[i].w <= 367 + 1e-6 && a[i].top >= 3 - 1e-6 && a[i].top + a[i].h <= 327 + 1e-6, '틀 안');
    for (let j = i + 1; j < a.length; j++) assert.ok(!O3.overlaps(a[i], a[j]), `${a[i].k}×${a[j].k}`);
  }
  // 벽 끝 이름표는 안쪽으로
  const e = O3.pillLayout([{ k: 'E', x: 2, y: 5, w: 40, h: 12 }], 300, 200)[0];
  assert.ok(e.left === 3 && e.top === 3);
});

test('🌙 그리기 멈춤 조건: 절전·화면 숨김이면 멈춤 · 다른 탭이면 걷기 계산만 · 아니면 그림', () => {
  assert.equal(O3.frameMode({}), 'render');
  assert.equal(O3.frameMode({ paused: true }), 'stop');
  assert.equal(O3.frameMode({ hidden: true }), 'stop');
  assert.equal(O3.frameMode({ tabOn: false }), 'step');
  assert.equal(O3.frameMode({ paused: true, tabOn: false }), 'stop');
});

test('🌙 자동 절전: 0이면 끔 · 분이 지나야 · 결재 창이 떠 있으면 절대 안 함 · 이미 절전이면 안 함', () => {
  assert.deepEqual(O3.AUTO_SLEEP_CHOICES, [0, 5, 10, 30]);
  assert.equal(O3.autoSleepDue({ min: 0, idleMs: 1e9 }), false);
  assert.equal(O3.autoSleepDue({ min: 5, idleMs: 4.9 * 60e3 }), false);
  assert.equal(O3.autoSleepDue({ min: 5, idleMs: 5 * 60e3 }), true);
  assert.equal(O3.autoSleepDue({ min: 10, idleMs: 60 * 60e3, approval: true }), false, '결재 창');
  assert.equal(O3.autoSleepDue({ min: 10, idleMs: 60 * 60e3, sleeping: true }), false);
  assert.equal(O3.autoSleepDue({ min: '30', idleMs: 31 * 60e3 }), true);
});

test('🏢 이름표 시간 · 바닥 고리 색 (일 초록 · 회의 파랑 · 말하고 기다림 주황)', () => {
  assert.equal(O3.fmtElapsed(0), '0:00'); assert.equal(O3.fmtElapsed(8500), '0:08'); assert.equal(O3.fmtElapsed(61000), '1:01'); assert.equal(O3.fmtElapsed(-5), '0:00');
  assert.equal(O3.ringKind({ busy: true, atMeet: true }, 0), 'work');
  assert.equal(O3.ringKind({ atMeet: true, talkUntil: 0 }, 0), 'meet');
  assert.equal(O3.ringKind({ atSell: true }, 0), 'meet');
  assert.equal(O3.ringKind({ talkUntil: 50 }, 10), 'wait');
  assert.equal(O3.ringKind({ talkUntil: 5 }, 10), null);
  assert.equal(O3.RING_COL.work, '#2fbf71'); assert.equal(O3.RING_COL.meet, '#3b82f6'); assert.equal(O3.RING_COL.wait, '#f0a830');
  for (const k of Object.keys(OF.AGENTS)) assert.ok(O3.LOOK[k]?.shirt && O3.LOOK[k]?.hair, `${k} 3D 모습`);
});

test('🏢 WebGL 확인: 없으면 끔 · 소프트웨어 렌더러는 픽셀 (force 면 켬은 create3d 에서)', () => {
  const doc = name => ({ createElement: () => ({ getContext: t => (name == null || t !== 'webgl2' ? null : { getExtension: e => (e === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : null), getParameter: () => name, RENDERER: 2 }) }) });
  assert.deepEqual(O3.glInfo(doc(null)), { ok: false, soft: false, name: '' });
  assert.equal(O3.glInfo(doc('Apple GPU')).soft, false);
  assert.equal(O3.glInfo(doc('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))')).soft, true);
  assert.equal(O3.glInfo(doc('llvmpipe (LLVM 15)')).soft, true);
  assert.equal(O3.glInfo({ createElement: () => { throw new Error('x'); } }).ok, false);
});

test('🌙 Office: 절전(paused)이면 rAF 를 더 안 부름 · 깨우면 다시 · 3D 켜면 이름표 위에 말풍선 · 누르기 한 곳', () => {
  const o = new OF.Office(el(), el());
  assert.equal(o.paused, false);
  const n0 = rafN; o._loop(1000); assert.equal(rafN, n0 + 1, '평소엔 다음 프레임');
  o.paused = true; assert.equal(o.paused, true); assert.equal(o.raf, 0);
  const n1 = rafN; o._loop(2000); assert.equal(rafN, n1, '절전이면 rAF 안 부름 (그리기·계산 0)');
  o.paused = false; assert.equal(rafN, n1 + 1, '깨우면 다시 돎');
  // 3D: frame 은 보일 때만 · 실패하면 r3fail
  let frames = 0, failed = null;
  o.use3d({ frame: () => { frames++; }, anchor: k => (k === 'TAPE' ? { x: 50, y: 40 } : null), boardPoint: () => ({ x: 1, y: 2 }), destroy() {} });
  o.prev = 0; o._loop(100); assert.equal(frames, 1);
  o.visible = false; o.prev = 200; o._loop(300); assert.equal(frames, 1, '안 보이면 걷기 계산만');
  o.visible = true; o.r3fail = e => { failed = e; }; o.r3.frame = () => { throw new Error('gl'); }; o.prev = 400; o._loop(500); assert.equal(failed?.message, 'gl');
  assert.deepEqual(o.boardPoint(), { x: 1, y: 2 });
  o.showBubble('TAPE', '체결 보는 중', 5000);
  assert.equal(o.bubbles.TAPE.style.left, Math.max(4, 50 - 30) + 'px', '이름표 위 (3D 앵커)');
  o.drop3d(); assert.equal(o.r3, null);
  assert.deepEqual(o.boardPoint(), { x: 10 + 136, y: 20 + 40 }, '픽셀: 예전 화이트보드 자리');
  // 누르기: 직원 → 말풍선 · 말풍선 떠 있고 노트 있으면 자세히 · 고양이 → 반짝 (바닥 g0)
  let opened = null; o.hasNote = () => true; o.onOpen = k => { opened = k; };
  o.tapWho('NOVA'); assert.ok(o.bubbles.NOVA.classList.contains('show'));
  o.tapWho('NOVA'); assert.equal(opened, 'NOVA');
  o.tapWho('NOBODY');
  o.tapCat(); assert.ok(o.fx.list.length > 0 && o.fx.list.every(p => p.g0 === o.cat.y));
  o.burst('buy'); assert.ok(o.fx.list.some(p => p.g0 === o.people.BLITZ.y));
  // 일한 시간
  const before = Date.now(); o.setBusy('SIM', true); assert.ok(o.people.SIM.busyAt >= before);
  const at = o.people.SIM.busyAt; o.setBusy('SIM', true); assert.equal(o.people.SIM.busyAt, at, '계속 일하면 처음 시간 그대로');
});

test('🏢 연결: main.js 3D 켜기·실패하면 픽셀 · ⚙ 저장 때 다시 · 자동 절전 (결재 창이면 안 함) · three 는 켤 때만', () => {
  const m = read('app/js/main.js'), o3 = read('app/js/office3d.js');
  assert.match(m, /import \{ autoSleepDue \} from '\.\/office3d\.js';/);
  assert.match(m, /async function sync3d\(\)/);
  assert.match(m, /const r = await m\.create3d\(office, \$\('#office'\)\.parentNode, \{ force \}\);/);
  assert.match(m, /catch \(e\) \{ o3dFailed = true;[^\n]*office\.drop3d\(\); \}/);
  assert.match(m, /office\.r3fail = e => \{\n  console\.warn\('3D 사무실 그리기 오류 → 픽셀 사무실', e\); office\.drop3d\(\);/);
  assert.match(m, /o3dFailed = false; sync3d\(\); \/\/ 🏢 v193/);
  assert.match(m, /const approval = !\$\('#approval'\)\.classList\.contains\('hide'\);\n  if \(approval\) lastTouch = Date\.now\(\);/, '결재 창 떠 있던 시간은 안 셈');
  assert.match(m, /sleeping: !\$\('#sleep'\)\.classList\.contains\('hide'\), approval \}\)\) enterSleep\('idle'\);/);
  assert.match(m, /function exitSleep\(\) \{[^}]*lastTouch = Date\.now\(\);/, '알람(ui.wake)으로 깨도 바로 다시 절전 안 함');
  assert.match(m, /visibilitychange', \(\) => \{ if \(!document\.hidden\) lastTouch = Date\.now\(\); \}/, '폰 다시 켜면 처음부터');
  assert.match(m, /office\.paused = true;/); assert.match(m, /office\.paused = false;/);
  assert.match(o3, /T = await import\('\.\/\.\.\/vendor\/three\.module\.min\.js'\);/, 'three 는 동적 import (픽셀이면 안 받음)');
  assert.doesNotMatch(o3, /^import .*three/m);
  assert.match(o3, /setPixelRatio\(prMax\(\)\)/, '화면 배율 최대 3 (v228.197 · 느리면 저절로 내림)');
  assert.ok(!/claude-|haiku|sonnet|opus/i.test(o3), '모델 이름 없음');
  const of = read('app/js/office.js');
  assert.match(of, /if \(dt >= \(show \? 30 : 66\)\)/, '3D 초당 30번 (60Hz 2칸 · 흔들려도 20번으로 안 떨어짐)');
  assert.match(of, /if \(this\._paused\) return;/);
});

test('📦 v193: SW pt-v198 + office3d.js + three 파일 · 모든 js 목록에 · ⚙ office3d·autoSleepMin (💰 기본 · 기본 켬/끔) · README', async () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.221';$/m);
  for (const f of ['js/office3d.js', 'vendor/three.module.min.js', 'vendor/three-LICENSE']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(read('app/vendor/three-LICENSE'), /MIT License/);
  const S = await import('../../app/js/store.js'), U = await import('../../app/js/settingsui.js');
  assert.equal(S.DEFAULT_SETTINGS.office3d, true); assert.equal(S.DEFAULT_SETTINGS.autoSleepMin, 0);
  assert.equal(U.FIELDS.office3d[0], 'base'); assert.equal(U.FIELDS.autoSleepMin[0], 'base');
  assert.equal(U.formDefault('office3d'), 'true'); assert.equal(U.formDefault('autoSleepMin'), '0');
  const idx = read('app/index.html');
  assert.match(idx, /<select name="office3d"><option value="true">/);
  assert.match(idx, /<select name="autoSleepMin"><option value="0">끔<\/option><option value="5">[^<]*<\/option><option value="10">[^<]*<\/option><option value="30">/);
  const md = read('app/README.md');
  assert.match(md, /## 🏢 v193 움직이는 3D 사무실 · 🌙 자동 절전/); assert.match(md, /서비스 워커 `pt-v198`/); assert.match(md, /\*\*v193\*\*/);
  const css = read('app/style.css');
  assert.match(css, /\.o3d #office\{display:none\}/);
});

test('🏢 v193 검사: 다른 탭·화면 숨김이면 3D 안 그림 (걷기 계산만) · 빠진 사람·바뀐 책상은 GPU 자원 정리', () => {
  const tabCls = new Set(['tab', 'on']);
  const cv = el(); cv.closest = () => ({ classList: { contains: c => tabCls.has(c) } });
  const o = new OF.Office(cv, el());
  let frames = 0; o.use3d({ frame: () => { frames++; }, anchor: () => null, boardPoint: () => ({ x: 0, y: 0 }), destroy() {} });
  o.prev = 0; o._loop(40); assert.equal(frames, 1, '사무실 탭');
  tabCls.delete('on'); const t0 = o.t; o.prev = 100; o._loop(140); assert.equal(frames, 1, '30ms 로는 계산도 안 함 (다른 탭은 66ms)');
  o.prev = 200; o._loop(270); assert.equal(frames, 1, '다른 탭: 그리기 없음'); assert.ok(o.t > t0, '걷기 계산은 계속');
  tabCls.add('on'); globalThis.document.hidden = true; o.prev = 300; o._loop(340); assert.equal(frames, 1, '화면 숨김');
  delete globalThis.document.hidden; o.prev = 400; o._loop(431); assert.equal(frames, 2, '30ms 넘으면 그림');
  // disposeTree: 모양은 모두 · 공유 재료는 남김
  const made = []; const mk = (shared) => { const m = { disposed: 0, dispose() { this.disposed++; } }; made.push([m, shared]); return m; };
  const g = () => ({ disposed: 0, dispose() { this.disposed++; } });
  const meshes = [{ isMesh: true, geometry: g(), material: mk(true) }, { isMesh: true, geometry: g(), material: [mk(false), mk(false)] }, { isPoints: true, geometry: g(), material: mk(false) }, { geometry: g() }];
  O3.disposeTree({ traverse: f => meshes.forEach(f) }, m => made.find(x => x[0] === m)[1]);
  assert.deepEqual(meshes.map(x => x.geometry.disposed), [1, 1, 1, 0]);
  assert.deepEqual(made.map(([m]) => m.disposed), [0, 1, 1, 1]);
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /scene\.remove\(c\.root, c\.ring\); disposeTree\(c\.root, isShared\); disposeTree\(c\.ring, \(\) => false\);/, '도현 빼기 때 3D 모델 정리');
  assert.match(o3, /if \(desks\) \{ scene\.remove\(desks\.g\); disposeTree\(desks\.g, isShared\); \}/, '책상 다시 만들 때 화면 재료 정리');
  assert.match(o3, /if \(g\.roundRect\) g\.roundRect\(x, y, w, h, r\); else g\.rect/, '옛 사파리');
});
