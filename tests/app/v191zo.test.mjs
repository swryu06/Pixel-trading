// 🧑‍⚖️ v191 도현 자리 없앰 (⚙ zenOff 켬): 사무실·회의실·직원 카드·직무표에서 도현 빠짐 · 도현 말은 다인 말풍선으로 · 끄면 다시 나타남
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 작은 가짜 DOM (Office 가 쓰는 것만)
const fakeCtx = () => ({ font: '', fillStyle: '', textBaseline: '', measureText: s => ({ width: [...String(s)].length * 5 }), fillRect() {}, fillText() {}, save() {}, restore() {}, setTransform() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, rect() {}, clip() {}, moveTo() {}, lineTo() {}, stroke() {} });
function el() {
  const cls = new Set(), kids = [];
  return {
    children: kids, style: { setProperty() {} }, textContent: '', offsetWidth: 100, offsetHeight: 20, scrollHeight: 10, clientHeight: 20,
    classList: { add: (...a) => a.forEach(x => cls.add(x)), remove: (...a) => a.forEach(x => cls.delete(x)), contains: x => cls.has(x), toggle: (x, on) => { (on ?? !cls.has(x)) ? cls.add(x) : cls.delete(x); } },
    appendChild(c) { kids.push(c); c.parentNode = this; return c; }, remove() {}, addEventListener() {}, querySelector() { return null; }, setAttribute() {},
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 0, top: 0 }),
    get text() { return [this.textContent, ...kids.map(k => k.text ?? k.textContent ?? '')].join(''); },
  };
}
globalThis.document = { createElement: t => (t === 'canvas' ? el() : el()), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 0;
{ const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { const t = st(f, ms); t.unref?.(); return t; }; } // 말풍선 90초 타이머가 시험을 붙잡지 않게
const OF = await import('../../app/js/office.js');
const mk = () => new OF.Office(el(), el());
const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

test('🧑‍⚖️ 자리: 도현 없음 · 다인이 강혁·동헌 사이 아래 가운데 · 리서치팀 안 · 겹침 없음 · 회의 땐 다인이 가운데', () => {
  const L = OF.layout(true), L0 = OF.layout(false);
  assert.ok(!('ZEN' in L.seats) && !('ZEN' in L.meet) && !('ZEN' in L.desk));
  assert.ok('ZEN' in L0.seats && 'ZEN' in L0.meet, '끄면 예전 그대로');
  const [bx] = L.seats.BULL, [ex] = L.seats.BEAR, [ix, iy] = L.seats.INSP;
  assert.ok(Math.abs(ix - (bx + ex) / 2) <= 4, '다인은 가운데 (표지판 띄우려 살짝 오른쪽)');
  assert.equal(iy, L.seats.BULL[1] + 74, '아랫줄');
  assert.deepEqual(L.meet.INSP, [180, 74], '회의 테이블 가운데');
  const people = Object.fromEntries(Object.keys(L.seats).map(k => [k, {}]));
  const bxs = OF.Office.prototype.boxes.call({ ctx: fakeCtx(), people, L });
  assert.ok(!bxs.ZEN);
  const sign = [255, 251, [...'리서치팀'].length * 9 + 8 + 2, 12], board = [316, 150, 36, 16]; // 표지판: 한글 실제 너비(약 9px) + 테두리
  for (const k of ['BULL', 'BEAR', 'INSP']) {
    const b = bxs[k];
    for (const r of [b.body, b.tag, b.desk]) assert.ok(r[0] >= 254 && r[0] + r[2] <= 358, `${k} 리서치팀 안`);
    assert.ok(!hit(b.tag, sign) && !hit(b.desk, sign) && !hit(b.body, sign), `${k} 표지판`);
    for (const [j, o] of Object.entries(bxs)) {
      if (j === k) continue;
      assert.ok(!hit(b.tag, o.tag), `${k}↔${j} 이름표`);
      assert.ok(!hit(b.tag, o.desk) && !hit(b.desk, o.tag), `${k}↔${j} 이름표·책상`);
      assert.ok(!hit(b.desk, o.desk), `${k}↔${j} 책상`);
      assert.ok(!hit(b.body, o.desk) && !hit(b.body, o.body), `${k}↔${j} 몸`);
    }
  }
  assert.ok(!hit(bxs.INSP.tag, board));
});

test('🧑‍⚖️ 말 나눔: 도현 말·일·서류는 다인 말풍선으로 (한 곳: office.who) · 다인 일과 겹쳐도 하나 끝나면 계속', () => {
  const o = mk();
  assert.equal(o.setZenOff(true), true); assert.equal(o.setZenOff(true), false, '같은 값이면 그대로');
  assert.ok(!o.people.ZEN);
  o.say('ZEN', '관망합니다');
  assert.ok(!o.bubbles.ZEN); assert.ok(o.bubbles.INSP.text.includes('관망합니다'));
  assert.equal(o.people.INSP.last, '관망합니다');
  assert.equal(o.status('ZEN'), o.status('INSP'));
  o.setBusy('INSP', true, '🔍 표 모으는 중'); o.setBusy('ZEN', true, '⚖'); o.setBusy('ZEN', false);
  assert.equal(o.people.INSP.busy, true, '다인 자기 일은 계속');
  o.setBusy('INSP', false); assert.equal(o.people.INSP.busy, false);
  o.gather([], ['BULL', 'BEAR', 'ZEN']);
  assert.ok(o.people.INSP.atMeet); assert.deepEqual(o.people.INSP.path.at(-1), [180, 74]);
  o.toss('NOVA', ['ZEN', 'INSP']); assert.equal(o.papers.list.length, 2, '다인에게 한 번만 (2장)');
  o.endMeeting(); assert.ok(!o.people.INSP.atMeet);
  // 도현이 있을 땐 예전 그대로
  const o2 = mk(); o2.say('ZEN', '판정'); assert.ok(o2.bubbles.ZEN && !o2.bubbles.INSP);
});

test('🧑‍⚖️ 켬/끔: 끄면 도현 다시 자리에 · 다인은 예전 자리 · 다시 켜면 빠짐 · 도현 몫 일은 내려놓음', () => {
  const o = mk();
  o.setZenOff(true);
  assert.deepEqual([o.people.INSP.x, o.people.INSP.y], OF.layout(true).seats.INSP);
  o.setBusy('ZEN', true);
  o.setZenOff(false);
  assert.deepEqual([o.people.ZEN.x, o.people.ZEN.y], [310, 278]);
  assert.deepEqual(o.people.INSP.path.at(-1), [214, 74], '회의 중이면 예전 회의 자리로');
  assert.equal(o.people.INSP.busy, false);
  o.endMeeting(); assert.deepEqual(o.people.INSP.path.at(-1), [344, 278], '돌아갈 땐 예전 자리');
  o.say('ZEN', '다시 판정'); assert.ok(o.bubbles.ZEN);
  o.setZenOff(true); assert.ok(!o.people.ZEN && !o.bubbles.ZEN);
});

test('🧑‍⚖️ 화면: 직원 카드·직무표에서 빠짐 · ⚙ 저장·다른 창 맞춤 · 기록 키는 그대로 · 매도 회의엔 도현 없음', () => {
  const m = read('app/js/main.js');
  assert.match(m, /const crewList = \(\) => CREW\.filter\(k => !\(zoUi\(\) && \(k === 'ZEN' \|\| k === 'BLITZ'\)\) && !goneNow\(\)\.includes\(k\)\);/); // 📝 v229 성안도 다인에 합침 · 🧹 v228.284 할 일이 없어진 직원도 뺌
  assert.match(m, /jobRows\(engine\.cfg, jobCtx\(\)\)\.filter\(r => !\(zoUi\(\) && \(r\.key === 'ZEN' \|\| r\.key === 'BLITZ'\)\)\)/);
  assert.match(m, /function zoUi\(\) \{ return true; \}/);
  assert.match(m, /office\.setZenOff\(zoUi\(\)\); \/\/ 🧑‍⚖️ v191/);
  assert.equal((m.match(/if \(office\.setZenOff\(zoUi\(\)\)\) renderJobs\(\);/g) || []).length, 2);
  assert.match(m, /say: \(who, text\) => \{ text = koNames\(text\); office\.say\(who, redact\(text\)\); pushLog\(who, text\);/, '기록은 도현 키 그대로');
  assert.ok(!/ZEN/.test(read('app/js/sellmeet.js')), '매도 회의(지훈·리스크팀)엔 도현 없음');
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.290';$/m);
});

test('🧑‍⚖️ 회의 끝: 도현 몫 일이 안 끝난 채 회의가 끝나도 다인은 다음 일 끝나면 쉼 (회의실에 갇히지 않음)', () => {
  const o = mk(); o.setZenOff(true);
  o.setBusy('ZEN', true); // 도현 판정 중 오류 → busy(ZEN,false) 안 옴
  o.endMeeting(); assert.equal(o.people.INSP.busy, false);
  o.setBusy('INSP', true); o.setBusy('INSP', false);
  assert.equal(o.people.INSP.busy, false, '남은 도현 몫 때문에 계속 일하는 중이면 안 됨');
  o.toMeeting('INSP'); o.people.INSP.path = []; o.t = o.people.INSP.meetUntil + 1; o.step(16);
  assert.ok(!o.people.INSP.atMeet, '조용해지면 자리로');
});
