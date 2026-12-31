// 📄 v226.18 보고서 들고 가기 (그림만): 영향 큰 분석 직원 1~2명이 회의실로 종이를 들고 갔다 옴
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
{ const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { const t = st(f, ms); t.unref?.(); return t; }; }
const C = await import('../../app/js/carry.js');
const OF = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');

const mk = (zo = true) => { const o = new OF.Office(el(), el()); o.wanderOff = true; if (zo) o.setZenOff(true); return o; };
const run = (o, ms, dt = 200) => { for (let t = 0; t < ms; t += dt) { o.t += dt; o.step(dt); } };
// 회의 계산표 한 줄 (agents calc[후보] 모양): [직원, 원래, 가중치, 환산, 몫]
const row = (m, extra = {}) => ({ s: Object.entries(m).map(([a, v]) => [a, v, 1, v, v]), ...extra });

test('📄 영향 큰 직원 고르기: 1등 · 2등은 70% 이상일 때만 · 몫은 절댓값', () => {
  assert.deepEqual(C.carryPick({ TAPE: 2, TARO: 1, NOVA: 0.5 }), ['TAPE']); // 1/2 = 50% → 1명
  assert.deepEqual(C.carryPick({ TAPE: 2, TARO: 1.4, NOVA: 0.5 }), ['TAPE', 'TARO']); // 70% 딱 → 2명
  assert.deepEqual(C.carryPick({ TAPE: 2, TARO: 1.39 }), ['TAPE']);
  assert.deepEqual(C.carryPick({ DIANA: -3, LEVI: 2.5 }), ['DIANA', 'LEVI'], '마이너스 몫도 영향');
  assert.deepEqual(C.carryPick({ ZEN: 9, BULL: 9, TAPE: 1 }), ['TAPE'], '분석 직원 7명만');
  assert.deepEqual(C.carryPick({}), []); assert.deepEqual(C.carryPick(null), []); assert.deepEqual(C.carryPick({ TAPE: 0, TARO: NaN }), []);
  // 계산표 한 줄 그대로 · 민재 코드(TARO_CODE) = 민재 · 시완 = 장면(kn) + 스퀴즈(sq)
  assert.deepEqual(C.carryPick(row({ TARO_CODE: 1.2, NOVA: 0.3 })), ['TARO']);
  assert.deepEqual(C.carryInf({ s: [], kn: [2, 0.5], sq: 0.5 }), { SIM: 1.5 });
  assert.deepEqual(C.carryInf({ s: [], kn: [2, 0.5], kz: '증명 전', sq: 0 }), { SIM: 0 }, '증명 전 장면 가점은 0 (점수판과 같음)');
  assert.deepEqual(C.carryPick({ ...row({ TAPE: 1.5 }), kn: [4, 0.5] }), ['SIM', 'TAPE']);
  assert.deepEqual(C.carryPick({ ...row({ TAPE: 1 }), kn: [4, 0.5] }), ['SIM']);
});

test('📄 같으면 정해진 순서 · 자리에 없는 직원은 뺌', () => {
  assert.deepEqual(C.carryPick({ LEVI: 1, VIBE: 1, TAPE: 1 }), ['TAPE', 'VIBE'], '같은 몫 → 시완·민재·하준·기찬·재윤·영민·헌재 순');
  assert.deepEqual(C.carryPick({ LEVI: 1, VIBE: 1, TAPE: 1 }), C.carryPick({ TAPE: 1, VIBE: 1, LEVI: 1 }), '입력 순서와 무관');
  assert.deepEqual(C.carryPick({ TAPE: 3, TARO: 2.5, NOVA: 2.4 }, k => k !== 'TAPE'), ['TARO', 'NOVA'], '없는 사람 빼고 다시 1·2등');
  const o = mk(); delete o.people.TAPE;
  const sent = o.carry(row({ TAPE: 3, TARO: 1 }));
  assert.deepEqual(sent, ['TARO'], '사무실에 없는 하준은 건너뜀');
  const o2 = mk(); o2.people.TAPE.away = { spot: 'water', phase: 'stay', route: [] };
  assert.deepEqual(o2.carry(row({ TAPE: 3 })), [], '산책 중이면 안 감');
});

test('📄 걸어가서 종이 놓고 자리로 · 말풍선 · 이름표 · 픽셀 그리기 · 3D 자리', () => {
  const o = mk(), shown = [];
  o.showBubble = (k, t) => shown.push([k, t]);
  const sent = o.carry(row({ TAPE: 2, TARO: 0.1 }));
  assert.deepEqual(sent, ['TAPE']);
  assert.deepEqual(shown, [['TAPE', '체결 보고서 가져갑니다!']], "말풍선: '하준 체결 보고서 가져갑니다!' (이름은 말풍선이 붙임)");
  const p = o.people.TAPE, seat = o.L.seats.TAPE.slice();
  assert.equal(p.carry.ph, 'go'); assert.equal(p.carry.tag, '📄 체결 보고서'); assert.ok(p.path.length > 0);
  assert.equal(OF.canWander(p, o.t), false, '들고 가는 중엔 산책 안 감');
  const sp = O3.spotOf('TAPE', p); assert.equal(sp.key, 'away:carry'); assert.ok(sp.z < -4.5 && sp.z > -O3.FZ3 && sp.x > 5.2 && sp.x < O3.FX3, '3D: 토론방(회의실 1) 탁자 옆');
  assert.ok(sp.way.length > 2, '3D 도 통로 길');
  o.draw(); // 종이 든 그림 (오류 없이)
  let n = 0; while (p.carry?.ph === 'go' && n++ < 300) run(o, 200);
  assert.equal(p.carry?.ph, 'drop', '도착 → 종이 놓음');
  assert.deepEqual([p.x, p.y], C.CARRY_SPOT2[0]);
  assert.ok(C.carryPaperOn(o, 0), '탁자 위 종이 보임'); o.draw();
  run(o, 40000);
  assert.equal(p.carry, null, '자리로 돌아오면 끝');
  assert.deepEqual([p.x, p.y], seat);
  assert.equal(o._carry.length, 0);
  run(o, 10000); assert.equal(C.carryPaperOn(o, 0), false, '종이는 잠깐만');
  assert.equal(O3.spotOf('TAPE', p).key, 'seat');
});

test('📄 한 번에 최대 2명 · 새 회의가 걷는 중에 열리면 지금 사람은 자리로', () => {
  const o = mk(); o.showBubble = () => {};
  assert.deepEqual(o.carry(row({ TAPE: 2, TARO: 1.8, NOVA: 1.7 })), ['TAPE', 'TARO'], '셋이 비슷해도 2명');
  const tp = o.people.TAPE;
  assert.deepEqual(o.carry(row({ NOVA: 2, DIANA: 1.9 })), ['NOVA', 'DIANA'], '새 회의 사람이 감 (돌아가는 사람이 자리를 막지 않음)');
  assert.equal(tp.carry, null); assert.ok(tp.path.length > 0, '전 회의 사람은 그냥 걸어서 자리로');
  run(o, 60000); assert.deepEqual([tp.x, tp.y], o.L.seats.TAPE);
  for (const k of ['NOVA', 'DIANA']) { assert.equal(o.people[k].carry, null); assert.deepEqual([o.people[k].x, o.people[k].y], o.L.seats[k]); }
  assert.deepEqual(o.carry(row({ TAPE: 2, TARO: 1.8 })), ['TAPE', 'TARO']);
  assert.ok(o._carry.length <= C.CARRY.max);
  for (let i = 0; i < 400; i++) { o.t += 200; o.step(200); if (i % 20 === 0) o.carry(row({ [['NOVA', 'DIANA', 'VIBE', 'LEVI', 'SIM'][i % 5]]: 2, TAPE: 1.9, TARO: 1.8 })); assert.ok(o._carry.length <= 2, '언제나 2명 이하'); }
  const slots = o._carry.map(k => o.people[k].carry.slot); assert.equal(new Set(slots).size, slots.length, '같은 자리에 둘이 안 섬');
  run(o, 120000); assert.equal(o._carry.length, 0);
  for (const k of Object.keys(C.CARRY_ROLE)) { const p = o.people[k]; if (p) assert.deepEqual([p.x, p.y], o.L.seats[k], `${k} 자리로`); }
});

test('📄 ⚙ 끔 → 안 감 (걷던 사람은 자리로) · 탭이 안 보이면 안 감 · 일이 오면 자리로', () => {
  const o = mk(); o.showBubble = () => {};
  o.carryOff = true; assert.deepEqual(o.carry(row({ TAPE: 2 })), []); assert.equal(o.people.TAPE.carry ?? null, null);
  o.carryOff = false; assert.deepEqual(o.carry(row({ TAPE: 2 })), ['TAPE']);
  o.carryOff = true; run(o, 400); assert.equal(o.people.TAPE.carry.ph, 'back'); run(o, 60000); assert.equal(o.people.TAPE.carry, null);
  o.carryOff = false; o.visible = false; assert.deepEqual(o.carry(row({ TAPE: 2 })), [], '사무실 탭이 안 보이면 안 함'); o.visible = true;
  globalThis.document.hidden = true; assert.deepEqual(o.carry(row({ TAPE: 2 })), []); delete globalThis.document.hidden;
  assert.deepEqual(o.carry(row({ LEVI: 2 })), ['LEVI']); run(o, 1000); o.setBusy('LEVI', true); run(o, 400);
  assert.equal(o.people.LEVI.carry.ph, 'back', '다음 분석이 오면 자리로'); run(o, 60000); assert.equal(o.people.LEVI.carry, null);
  // 도현 빼기 켬/끔으로 자리 다시 잡으면 바로 끝
  assert.deepEqual(o.carry(row({ VIBE: 2 })), ['VIBE']); run(o, 2000); o.setZenOff(false); run(o, 400); assert.equal(o.people.VIBE.carry, null);
});

test('📄 연결: 회의 계산표를 gather 로 · 설정 기본 켬 · 서비스 워커 · README', async () => {
  const ag = readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  assert.match(ag, /io\.gather\?\.\(\[[^\]]+\][^;]*, calc\?\.\[c\.market\] \|\| null\)/);
  const en = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(en, /gather: \(froms, to, inf\) => this\.ui\.gather\?\.\(froms, to, inf\)/);
  const m = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /gather: \(froms, to, inf\) => \{ office\.gather\(froms, to\); try \{ office\.carry\?\.\(inf\); \}/);
  assert.match(m, /c\.reportCarry = f\.elements\.reportCarry\.value !== 'false'/);
  assert.match(m, /office\.carryOff = engine\.cfg\?\.reportCarry === false/);
  const S = await import('../../app/js/store.js'); assert.equal(S.DEFAULT_SETTINGS.reportCarry, true);
  const U = await import('../../app/js/settingsui.js'); assert.equal(U.FIELDS.reportCarry[0], 'base'); assert.equal(U.formDefault('reportCarry'), 'true');
  const idx = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(idx, /📄 보고서 들고 가기[^<]*<select name="reportCarry"><option value="true">켬[^<]*<\/option><option value="false">끔<\/option><\/select>/);
  const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'); assert.match(sw, /'js\/carry\.js'/);
  const rd = readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8'); assert.match(rd, /v226\.18 📄 보고서 들고 가기/);
  assert.deepEqual(Object.values(C.CARRY_ROLE), ['장면', '차트', '체결', '뉴스', '수급', '분위기', '선물']);
});

test('📄 검사 고침: 걷는 중 새 회의 (분석 1번에 후보 여러 개) → 새 1~2명이 감 · 자리 안 겹침', () => {
  const o = mk(); o.showBubble = () => {};
  assert.deepEqual(o.carry(row({ TAPE: 3, DIANA: 2.8 })), ['TAPE', 'DIANA']); run(o, 3000);
  assert.deepEqual(o.carry({ ...row({ NOVA: 5 }), kn: [4, 1] }), ['NOVA', 'SIM'], '검사 재현: 전엔 아무도 안 감');
  assert.deepEqual(o._carry, ['NOVA', 'SIM']);
  assert.equal(o.people.TAPE.carry, null); assert.equal(o.people.DIANA.carry, null);
  assert.deepEqual(o._carry.map(k => o.people[k].carry.slot).sort(), [0, 1]);
  // 하나만 남고 하나가 새로: 남은 사람 자리는 그대로, 새 사람은 다른 자리
  run(o, 500); const s0 = o.people.SIM.carry.slot;
  assert.deepEqual(o.carry(row({ SIM: 3, LEVI: 2.5 })), ['LEVI']);
  assert.equal(o.people.SIM.carry.slot, s0); assert.equal(o.people.LEVI.carry.slot, 1 - s0);
  run(o, 120000); assert.equal(o._carry.length, 0);
  for (const k of Object.keys(C.CARRY_ROLE)) assert.deepEqual([o.people[k].x, o.people[k].y], o.L.seats[k], `${k} 자리로`);
});

test('📄 검사 고침: 돌아가던 중 또 뽑힘 → 지금 위치에서 다시 회의실로 (책상 뚫고 안 감)', () => {
  const o = mk(); o.showBubble = () => {};
  const p = o.people.TAPE;
  o.carry(row({ TAPE: 2 })); let n = 0; while (p.carry?.ph !== 'back' && n++ < 400) run(o, 200);
  run(o, 1500); assert.equal(p.carry.ph, 'back'); const at = [p.x, p.y];
  assert.deepEqual(o.carry(row({ TAPE: 2 })), [], '이미 걷는 중이라 새로 보낸 건 아님');
  assert.equal(p.carry.ph, 'go'); assert.equal(o._carry.length, 1);
  const first = p.path[0]; assert.ok(Math.hypot(first[0] - at[0], first[1] - at[1]) <= 40, `가까운 점부터 (${at} → ${first})`);
  assert.deepEqual(p.path.at(-1), C.CARRY_SPOT2[p.carry.slot]);
  // 걷는 자취가 한 발에 25px 넘게 안 뜀 · 자리로 다시 돌아옴
  let last = at.slice(), jump = 0; for (let i = 0; i < 400; i++) { o.t += 100; o.step(100); jump = Math.max(jump, Math.hypot(p.x - last[0], p.y - last[1])); last = [p.x, p.y]; }
  assert.ok(jump < 25); assert.equal(p.carry, null); assert.deepEqual([p.x, p.y], o.L.seats.TAPE);
});

test('📄 검사 고침: 3D 그리기가 멈춘 탭이면 3D 걸음을 안 기다림 (90초 멈춤 없음)', () => {
  const o = mk(); o.showBubble = () => {};
  o.r3 = { walking: () => true }; // 3D 사람이 계속 '걷는 중' (그리기 멈춤)
  o.carry(row({ LEVI: 2 })); o.visible = false;
  run(o, 30000); assert.equal(o.people.LEVI.carry, null, '안 보이는 탭 → 2D 길만 보고 끝냄');
  assert.equal(o._carry.length, 0);
  o.visible = true; o.carry(row({ LEVI: 2 })); run(o, 30000);
  assert.equal(o.people.LEVI.carry?.ph, 'go', '보이는 탭이면 3D 걸음을 기다림 (그대로)');
  o.r3 = null;
});
