// 🏃 v228.38 회의가 시작되면 쉬던 직원이 각자 자리로 뛰어감 (그림만): 회의 때만 2배 · '!' 1초 · 컵 내려놓기 · 말풍선은 최대 2초만 기다림 (엔진은 안 기다림)
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function el() {
  const kids = [], cls = new Set();
  return {
    width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, scrollHeight: 10, clientHeight: 10, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: (c, v) => ((v ?? !cls.has(c)) ? cls.add(c) : cls.delete(c)) },
    appendChild: k => { kids.push(k); return k; }, insertBefore: k => k, remove() {}, addEventListener() {}, querySelector: () => null, closest: () => null,
    getContext: () => ({ save() {}, restore() {}, setTransform() {}, measureText: s => ({ width: String(s).length * 5 }), fillRect() {}, fillText() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, rect() {}, clip() {} }),
    getBoundingClientRect: () => ({ width: 360, height: 460, left: 10, top: 20 }),
  };
}
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const LF = await import('../../app/js/life3d.js');
const OF = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');
const src = readFileSync(new URL('../../app/js/office3d.js', import.meta.url), 'utf8');

test('🏃 뛰기는 회의로 부를 때만 (2배) · 그냥 돌아올 땐 걷기 · 컵 내려놓는 동안은 멈춤', () => {
  assert.equal(LF.RUSH.speed, 2);
  assert.equal(LF.rushMul(null, 0), 1, '뛰기 없음 → 보통 걸음');
  const r = LF.rushStart(1000);
  assert.equal(LF.rushMul(r, 1000), 2); assert.equal(LF.rushMul(r, 1000 + LF.RUSH.max), 1, '너무 오래면 끝');
  const rc = LF.rushStart(1000, 'coffee');
  assert.equal(rc.go, 1000 + LF.RUSH.put); assert.equal(LF.rushMul(rc, 1200), 1); assert.equal(LF.rushMul(rc, rc.go), 2);
  // 쉬던 사람 부르기: go·stay·back 만 · 수다 상대(host)도 풀림 · 앉아 있는 사람은 안 부름
  const L = LF.mkLife(1);
  Object.assign(L.who, { NOVA: { ph: 'stay', spot: 'coffee', with: null }, TARO: { ph: 'go', spot: 'chat', with: 'VIBE' }, VIBE: { ph: 'host', with: 'TARO' }, SIM: { ph: 'back', spot: 'water' }, LEVI: { ph: 'idle' } });
  const cat = { petBy: null };
  const got = LF.lifeRecall(L, 5000, cat).map(x => x.k).sort();
  assert.deepEqual(got, ['NOVA', 'SIM', 'TARO']);
  for (const k of ['NOVA', 'SIM', 'TARO', 'VIBE']) assert.equal(L.who[k].ph, 'idle', k);
  assert.ok(L.who.NOVA.next > 5000, '다음 쉬는 시간은 나중');
  assert.deepEqual(LF.lifeRecall(LF.mkLife(2), 0), [], '쉬던 사람 없으면 아무도 안 뜀');
  // 한 사람만 부르기
  const L2 = LF.mkLife(3); Object.assign(L2.who, { NOVA: { ph: 'stay', spot: 'water' }, TARO: { ph: 'stay', spot: 'plant' } });
  assert.deepEqual(LF.lifeRecall(L2, 0, null, ['TARO']).map(x => x.k), ['TARO']); assert.equal(L2.who.NOVA.ph, 'stay');
  // 회의 시작 = 꺼짐 → 켜짐 일 때만
  assert.equal(LF.meetRise(false, true), true); assert.equal(LF.meetRise(true, true), false); assert.equal(LF.meetRise(true, false), false);
  // 3D: 뛰기는 회의 시작(meetRise) · 회의에 불림(inM) 때만 만들고 · 걸음 속도에 곱함 · 🧘 동작 줄이기면 안 뜀
  const calls = src.split('\n').filter(l => /rushGo\(/.test(l));
  assert.equal(calls.length, 2, calls.join('\n'));
  assert.ok(calls.some(l => /meetRise\(meetWas, meetNow\)/.test(l)) && calls.some(l => /inM && !c\.inM/.test(l)));
  assert.match(src, /const rushGo = \(k, now\) => \{ const c = chars\[k\]; if \(!c \|\| calm\) return;/);
  assert.match(src, /walk3\(c, dt \/ 1000 \* SPEED \* rushMul\(ru, t\)\)/);
  assert.equal((src.match(/c\.rush = /g) || []).length, 2, '만들기 · 끝내기 두 곳뿐');
  assert.match(src, /run: c\.runAmt/);
  // 몸 좌우 흔들기(rotation.z)는 주석 안에 묻히면 안 됨 (반응 포즈 기울기를 되돌림)
  const zl = src.split('\n').find(l => l.includes('c.body.rotation.z = Math.sin(ph) * 0.045 * walkAmt;'));
  assert.ok(zl, 'rotation.z 줄'); assert.ok(!zl.slice(0, zl.indexOf('c.body.rotation.z = Math.sin(ph)')).includes('//'), '주석 안에 있으면 안 됨');
});

test("❗ 머리 위 '!' 는 뛰기 시작부터 1초만", () => {
  const r = LF.rushStart(10000);
  assert.equal(LF.bangOn(null, 10000), false);
  assert.equal(LF.bangOn(r, 9999), false);
  assert.equal(LF.bangOn(r, 10000), true); assert.equal(LF.bangOn(r, 10999), true);
  assert.equal(LF.bangOn(r, 11000), false); assert.equal(LF.RUSH.bang, 1000);
  assert.match(src, /className: 'o3bang', textContent: '!'/);
  assert.match(readFileSync(new URL('../../app/style.css', import.meta.url), 'utf8'), /\.o3bang\{/);
});

test('☕ 커피·정수기에 서 있던 사람은 컵을 데스크·정수기 위에 내려놓고 뜀 · 컵은 잠깐 뒤 치움', () => {
  assert.equal(LF.cupHeld('life:coffee', false), true); assert.equal(LF.cupHeld('life:water', false), true); assert.equal(LF.cupHeld('away:coffee', false), true);
  assert.equal(LF.cupHeld('life:coffee', true), false, '가는 중엔 아직 컵 없음');
  for (const g of ['life:window', 'life:sofa', 'seat', 'meet', 'life:chat', '']) assert.equal(LF.cupHeld(g, false), false, g);
  assert.equal(LF.cupSpot('life:coffee'), 'coffee'); assert.equal(LF.cupSpot('life:plant'), null);
  const r = LF.rushStart(0, 'water'); assert.equal(r.cup, 'water'); assert.ok(r.go > 0 && r.go <= 500, '잠깐만 멈춤');
  assert.equal(LF.rushStart(0, null).go, 0, '컵 없으면 바로 뜀');
  assert.ok(LF.RUSH.cup >= 1500 && LF.RUSH.cup <= 4000);
  assert.match(src, /if \(ru && ru\.cup && t >= ru\.go\) \{ dropCup\(ru\.cup, t\); ru\.cup = null; \}/);
  assert.match(src, /m\.visible && t >= m\.userData\.until\) \{ m\.visible = false/);
  // 내려놓는 자리: 안내 데스크 위 · 정수기 위 (서 있던 곳 바로 앞)
  const m = /coffee: \[-2\.55, 1\.01, RECEP3\[1\] - 0\.25\], water: \[COOL3\[0\] \+ 0\.17, 1\.07, COOL3\[1\] - 0\.17\]/.exec(src); assert.ok(m, 'CUP3');
  const [, , cw] = O3.SPOT3.coffee, [, , ww] = O3.SPOT3.water;
  assert.ok(Math.hypot(-2.55 - cw[0], 9.31 - 0.25 - cw[1]) < 1, '커피 서는 곳 앞'); assert.ok(Math.hypot(-0.03 - ww[0], 9.08 - ww[1]) < 1, '정수기 서는 곳 앞');
});

test('💬 말풍선은 뛰는 사람이 앉을 때까지 최대 2초만 기다림 · 말·바쁨 상태는 바로 (엔진 안 막음) · 3D 아니면 그대로', async () => {
  assert.equal(OF.BUBBLE_WAIT, 2000);
  assert.equal(OF.bubbleHold(true, 0), true); assert.equal(OF.bubbleHold(true, 1999), true); assert.equal(OF.bubbleHold(true, 2000), false); assert.equal(OF.bubbleHold(false, 0), false);
  assert.equal(LF.rushWait([{ rush: { at: 0 }, path: [{}] }]), true); assert.equal(LF.rushWait([{ rush: { at: 0 }, path: [] }]), false); assert.equal(LF.rushWait([{ rush: null, path: [{}] }]), false);
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e6 });
  try {
    const o = new OF.Office(el(), el()), k = Object.keys(o.people)[0];
    // 2D (3D 없음): 바로 보임
    o.say(k, '안녕'); assert.ok(o.bubbles[k]?.classList.contains('show'));
    o.clearBubbles();
    // 3D 에서 뛰는 중: 상태는 바로 · 말풍선만 기다림 → 2초면 그냥 보임
    let rushing = true; o.r3 = { rushing: () => rushing, anchor: () => null, destroy() {} };
    o.t = 5000; o.say(k, '회의 시작합니다');
    assert.equal(o.people[k].last, '회의 시작합니다'); assert.ok(o.people[k].talkUntil > o.t, '말한 상태는 바로');
    o.setBusy(k, true); assert.equal(o.people[k].busy, true, '일 상태도 바로');
    assert.equal(o.bubbles[k].classList.contains('show'), false, '아직 안 보임');
    mock.timers.tick(1500); assert.equal(o.bubbles[k].classList.contains('show'), false);
    mock.timers.tick(600); assert.equal(o.bubbles[k].classList.contains('show'), true, '최대 2초');
    // 앉으면 바로
    o.clearBubbles(); o.say(k, '다시'); mock.timers.tick(300); assert.equal(o.bubbles[k].classList.contains('show'), false);
    rushing = false; mock.timers.tick(100); assert.equal(o.bubbles[k].classList.contains('show'), true, '다 앉으면 바로');
    // 같은 사람 옛 말풍선은 버림 · 일 끝나면 기다리던 일 말풍선 버림
    o.clearBubbles(); rushing = true; o.showBubble(k, '하나', 9000); o.showBubble(k, '둘', 9000); assert.equal(o._bubQ.length, 1); assert.equal(o._bubQ[0].text, '둘');
    o.clearBubbles(); o.showBubble(k, '일하는 중', 9000, true); o.setBusy(k, false); assert.equal(o._bubQ.length, 0);
    // 👆 사람을 누르면 뛰는 중이어도 바로 · 기다리던 그 사람 옛 말은 버림
    o.clearBubbles(); o.showBubble(k, '옛 말', 9000); assert.equal(o._bubQ.length, 1);
    o.tapWho(k); assert.equal(o.bubbles[k].classList.contains('show'), true, '누르면 바로'); assert.equal(o._bubQ.length, 0);
  } finally { mock.timers.reset(); }
  // 엔진·회의 쪽 코드는 말풍선 기다림을 모름 (office.js 안에서만)
  for (const f of ['app/js/main.js', 'app/js/engine.js']) { let s = ''; try { s = readFileSync(new URL('../../' + f, import.meta.url), 'utf8'); } catch { continue; } assert.ok(!/rushing|bubbleHold|_bubQ/.test(s), f); }
});
