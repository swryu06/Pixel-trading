// 🏆 v226.13 3D 결과 연출 (🪧 나무 간판): 차례 줄(한 번에 하나·같은 순서·절전 처리) · 3D/픽셀 길 · 결과 → 연출 종류·알약 · ⚙ 켬/끔 · 동작 줄이기 · 정리(새는 것 없음) · 글꼴
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function fakeCtx() { return { save() {}, restore() {}, setTransform() {}, measureText: s => ({ width: [...String(s)].length * 5 }), set font(v) {}, fillRect() {}, fillText() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, rect() {}, clip() {} }; }
function el() {
  const cls = new Set();
  return {
    width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: () => {} },
    appendChild: k => k, remove() {}, addEventListener() {}, querySelector: () => null, closest: () => null,
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 0, top: 0 }),
  };
}
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const FX = await import('../../app/js/fx3d.js');
const OF = await import('../../app/js/office.js');
const T = await import('../../app/vendor/three.module.min.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 가짜 시계·타이머
function clock() {
  let now = 0, id = 0; const timers = new Map();
  return {
    now: () => now,
    timer: (f, ms) => { timers.set(++id, { f, at: now + ms }); return id; },
    clear: i => timers.delete(i),
    run(ms) { const end = now + ms; for (;;) { let best = null; for (const [i, t] of timers) if (t.at <= end && (!best || t.at < best[1].at)) best = [i, t]; if (!best) break; timers.delete(best[0]); now = best[1].at; best[1].f(); } now = end; },
    get n() { return timers.size; },
  };
}
const P = {
  buy: { kind: 'buy', name: '비트코인', krw: 50000, stopPct: 1.5, targetPct: 3 },
  scout: { kind: 'buy', tag: 'scout', name: '도지', krw: 20000, stopPct: 1.2, targetPct: 2 },
  fast: { kind: 'buy', tag: 'fast', name: '도지', krw: 20000, stopPct: 1.2, targetPct: 2 },
  add: { kind: 'buy', tag: 'add', name: '도지', krw: 20000, stopPct: 1.2, targetPct: 2 },
  win: { kind: 'sell', name: 'BTC', pct: 1.2, pnl: 3400, why: '목표가' },
  even: { kind: 'sell', name: 'BTC', pct: 0, pnl: 0 },
  lose: { kind: 'sell', name: '이더리움', pct: -0.8, pnl: -2100, why: '손절' },
  part: { kind: 'part', name: '리플', pnl: 1500, why: '50% 먼저 익절' },
  nope: { kind: 'nope', name: '솔라나', verdict: '관망', conf: 40, why: '과열' },
};

test('🎯 결과 내용 → 연출 종류 · 큰 글자 · 색 (pxPop 과 같은 기준) · 두 줄 · 🪧 알약', () => {
  const k = o => FX.fxOf(o);
  assert.deepEqual([k(P.buy).fx, k(P.buy).big, k(P.buy).color], ['buy', 'BUY!', '#5ad1ff']);
  assert.equal(k(P.scout).big, 'GO!'); assert.equal(k(P.fast).big, 'GO!'); assert.equal(k(P.add).big, 'MORE!');
  assert.deepEqual([k(P.win).fx, k(P.win).big, k(P.win).color], ['win', 'WIN!', '#ff5a5a']);
  assert.equal(k(P.even).fx, 'win', '본전(0)은 pxPop 처럼 WIN');
  assert.deepEqual([k(P.lose).fx, k(P.lose).big, k(P.lose).color], ['lose', 'LOSE…', '#6b8cff']);
  assert.deepEqual([k(P.part).fx, k(P.part).big, k(P.part).color], ['bonus', 'BONUS!', '#ffd23f']);
  assert.deepEqual([k(P.nope).fx, k(P.nope).big, k(P.nope).color], ['pass', 'PASS', '#9aa4b2']);
  assert.deepEqual(k(P.win).card, ['WIN! BTC', '+1.2% · +3,400원']);
  assert.deepEqual(k(P.lose).card, ['LOSE… 이더리움', '-0.8% · -2,100원']);
  assert.deepEqual(k(P.part).card, ['BONUS! 리플', '+1,500원']);
  assert.deepEqual(k(P.buy).card, ['BUY! 비트코인', '50,000원 · 손절 −1.5%']);
  assert.deepEqual(k(P.nope).card, ['PASS 솔라나', '관망 · 확신 40']);
  assert.match(k(P.win).sr, /^WIN! BTC \+1\.2% · \+3,400원 · 목표가$/, '화면 읽기 한 줄');
  assert.doesNotThrow(() => FX.fxOf({})); assert.doesNotThrow(() => FX.fxOf());
  // 🪧 알약: 이름 · 금액 · 색 (오르면 빨강 up · 내리면 파랑 dn) · 매수 목표 · 거절 이유·점수 (도현/다인 이름)
  assert.deepEqual(k(P.win).pill, { name: 'BTC', main: '+1.2% · +3,400원', extra: '', sub: '', tone: 'up', why: '', score: '' });
  assert.deepEqual(k(P.lose).pill, { name: '이더리움', main: '-0.8% · -2,100원', extra: '', sub: '', tone: 'dn', why: '', score: '' });
  assert.equal(k(P.even).pill.tone, '', '본전은 색 없음'); assert.equal(k(P.part).pill.tone, 'up');
  assert.deepEqual(k(P.buy).pill, { name: '비트코인', main: '50,000원 · 손절 −1.5%', extra: '목표 +3%', sub: '', tone: 'buy', why: '', score: '' });
  for (const o of [P.scout, P.fast, P.add]) { assert.equal(k(o).pill.tone, 'buy'); assert.equal(k(o).pill.extra, '목표 +2%'); }
  const ps = FX.fxOf({ ...P.nope, score: '거절 맞음 62% (14건)' }, { zen: '다인' }).pill;
  assert.deepEqual(ps, { name: '솔라나', main: '다인 관망 · 확신 40', extra: '', sub: '과열 · 거절 맞음 62% (14건)', tone: 'pass', why: '과열', score: '거절 맞음 62% (14건)' });
  assert.equal(k({ kind: 'sell', pct: 2 }).pill.tone, 'up', 'pnl 없으면 % 로 색');
  assert.equal(FX.fxOf({ kind: 'sell', name: '가'.repeat(40), pnl: 1 }).pill.name.length, 24, '너무 긴 이름은 24자 (화면에서는 …)');
});

test('🧭 3D/픽셀 길: 3D 사무실(연출 함수) + ⚙ 켬이면 3d · 아니면 예전 픽셀 팝업', () => {
  const r3 = { fx() {} };
  assert.equal(FX.fxRoute({ r3, on: true }), '3d');
  assert.equal(FX.fxRoute({ r3, on: false }), 'px', '⚙ 끔');
  assert.equal(FX.fxRoute({ r3: null, on: true }), 'px', '픽셀 사무실');
  assert.equal(FX.fxRoute({ r3: {}, on: true }), 'px', '연출 함수 없는 옛 3D');
  assert.equal(FX.fxRoute(), 'px');
});

test('🎮 차례 줄: 한 번에 하나 · 들어온 순서 · 3.9초마다 다음 · 던져도 계속', () => {
  const c = clock(), seen = [];
  const q = new FX.FxQueue({ play: o => { seen.push(o.name); if (o.name === 'X') throw new Error('그림 오류'); }, now: c.now, timer: c.timer, clear: c.clear });
  q.push({ name: 'A' }); q.push({ name: 'X' }); q.push({ name: 'B' });
  assert.deepEqual(seen, ['A'], '첫 번째만 바로');
  c.run(3800); assert.deepEqual(seen, ['A']);
  c.run(200); assert.deepEqual(seen, ['A', 'X']);
  c.run(3900); assert.deepEqual(seen, ['A', 'X', 'B'], '그림 오류가 나도 다음 것');
  c.run(3900); assert.equal(q.busy, false); assert.equal(q.length, 0); assert.equal(c.n, 0, '타이머 안 남음');
  assert.equal(q.played, 3);
  q.push({ name: 'C' }); assert.deepEqual(seen.at(-1), 'C', '비면 바로');
  assert.equal(FX.FXC.dur, 3900, 'pxPop 과 같은 3.9초');
});

test('💤 절전·숨김(stop): 연출 안 함 · 마지막 결과 하나만 남겼다가 깨면 보여 줌 · 5분 넘으면 조용히 버림', () => {
  const c = clock(), seen = []; let mode = 'stop';
  const q = new FX.FxQueue({ play: o => seen.push(o.name), mode: () => mode, now: c.now, timer: c.timer, clear: c.clear });
  q.push({ name: 'A' }); q.push({ name: 'B' }); q.push({ name: 'C' });
  c.run(5000); assert.deepEqual(seen, [], 'stop 이면 연출 안 함');
  assert.equal(q.length, 1, '마지막 하나만'); assert.equal(q.q[0].o.name, 'C'); assert.equal(q.dropped, 2);
  mode = 'render'; q.kick(); assert.deepEqual(seen, ['C'], '깨면 바로 (kick)');
  c.run(4000); assert.equal(q.busy, false);
  // 연출 도중 잠들어도 줄은 안 잃음
  q.push({ name: 'D' }); q.push({ name: 'E' }); mode = 'stop'; c.run(4000); assert.deepEqual(seen, ['C', 'D']); assert.equal(q.length, 1);
  mode = 'step'; c.run(1500); assert.deepEqual(seen, ['C', 'D', 'E'], '다른 탭(step)은 그대로 보여 줌 (pxPop 처럼)');
  c.run(4000);
  // 오래 잠듦 → 버림
  mode = 'stop'; q.push({ name: 'OLD' }); c.run(6 * 60e3); mode = 'render'; q.kick();
  assert.deepEqual(seen, ['C', 'D', 'E'], '5분 넘은 결과는 버림'); assert.equal(q.length, 0); assert.equal(q.busy, false);
  q.kick(); // 비었을 때 kick 은 아무 일 없음
  assert.equal(q.busy, false);
  q.clear(); assert.equal(c.n, 0);
});

test('🙌 직원 반응 계획: WIN 뛰며 박수 · LOSE 어깨 처짐 + 동헌 끄덕 · 매수 승우 도장 · 도현 빼기면 다인', () => {
  assert.deepEqual(FX.reactPlan('win', { meet: ['WATCH', 'AGGR'] }), { ACE: 'cheer', ZEN: 'cheer', BULL: 'cheer', WATCH: 'cheer', AGGR: 'cheer' });
  assert.deepEqual(FX.reactPlan('lose', { zen: 'INSP' }), { BEAR: 'nod', ACE: 'slump', INSP: 'slump', BULL: 'slump' });
  assert.equal(FX.reactPlan('lose', { meet: ['BEAR'] }).BEAR, 'nod', '동헌은 회의에 있어도 끄덕');
  assert.deepEqual(FX.reactPlan('buy'), { ACE: 'stamp', BULL: 'clap' });
  assert.deepEqual(FX.reactPlan('bonus'), { ACE: 'clap', ZEN: 'clap' });
  assert.deepEqual(FX.reactPlan('pass'), {});
  assert.deepEqual(FX.reactPlan('win', { has: k => k !== 'BULL' }), { ACE: 'cheer', ZEN: 'cheer' }, '없는 직원 빼기');
});

test('🙌 Office.react: 상태에만 적음 · 시간 지나면 끝 · 자리·회의·걷기 상태는 그대로', () => {
  const o = new OF.Office(el(), el());
  const before = JSON.stringify(Object.fromEntries(Object.entries(o.people).map(([k, p]) => [k, [p.x, p.y, p.atMeet, p.atSell, p.path?.length]])));
  o.react({ ACE: 'cheer', NOBODY: 'cheer', BEAR: 'nod', ZEN: 5 }, 2600);
  assert.deepEqual(Object.keys(o.reacts.plan).sort(), ['ACE', 'BEAR'], '없는 직원·잘못된 값 빼기');
  assert.deepEqual(o.reaction('ACE'), { kind: 'cheer', age: 0 }); assert.equal(o.reaction('SIM'), null);
  o.t += 1000; assert.deepEqual(o.reaction('BEAR'), { kind: 'nod', age: 1000 });
  o.t += 1700; assert.equal(o.reaction('ACE'), null); assert.equal(o.reacts, null, '끝나면 지움');
  const after = JSON.stringify(Object.fromEntries(Object.entries(o.people).map(([k, p]) => [k, [p.x, p.y, p.atMeet, p.atSell, p.path?.length]])));
  assert.equal(after, before);
  assert.equal(o.react({}), null);
});

test('💡 조명: WIN 금빛 · LOSE 파랑 · 0.25초에 최대 → 1.5초에 원래대로 · 매수·거절은 없음', () => {
  assert.equal(FX.tintAt('win', 0), 0); assert.equal(FX.tintAt('win', 300), 1); assert.ok(FX.tintAt('win', 1000) > 0 && FX.tintAt('win', 1000) < 1);
  assert.equal(FX.tintAt('win', 1500), 0); assert.equal(FX.tintAt('lose', 400), 1); assert.equal(FX.tintAt('bonus', 400), 0.5);
  assert.equal(FX.tintAt('buy', 400), 0); assert.equal(FX.tintAt('pass', 400), 0); assert.equal(FX.tintAt('win', -5), 0);
  let prev = 1; for (let a = 600; a <= 1500; a += 100) { const v = FX.tintAt('win', a); assert.ok(v <= prev + 1e-9); prev = v; }
});

// 🪧 나무 간판 엔진 (진짜 three · 가짜 캔버스 · 가짜 HTML 칸)
const anyCtx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? s => ({ width: String(s).length * 50 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const mkCanvas = (w, h) => ({ width: w, height: h, getContext: () => anyCtx() });
function fakeOv() {
  const kids = [];
  const mk = () => { const cls = new Set(); const e = { style: {}, innerHTML: '', offsetWidth: 210, attrs: {}, setAttribute(k, v) { e.attrs[k] = v; }, querySelector: () => null, remove() { const i = kids.indexOf(e); if (i >= 0) kids.splice(i, 1); }, classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) } }; Object.defineProperty(e, 'className', { get: () => [...cls].join(' '), set: v => { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => cls.add(c)); } }); return e; };
  return { kids, ownerDocument: { createElement: mk }, appendChild: e => { kids.push(e); return e; } };
}
function fakeBox() { const cls = new Set(); return { cls, classList: { add: c => cls.add(c), remove: c => cls.delete(c) } }; }
// office3d 와 같은 카메라 (정사영 아이소 · 카드 358×300)
function isoCam(zoom = 1) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  cam.position.copy(new T.Vector3(1, 1, 1).normalize().multiplyScalar(60)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const w = 30 / zoom, h = w * 300 / 358, cy = zoom > 1 ? 2.2 : 1;
  Object.assign(cam, { left: -w / 2, right: w / 2, top: cy + h / 2, bottom: cy - h / 2 }); cam.updateProjectionMatrix(); return cam;
}
function rig({ cam = new T.OrthographicCamera(), view = null, ov = null, box = null } = {}) {
  let now = 0;
  const scene = new T.Scene(), hemi = new T.HemisphereLight('#fff7ec', '#b9a58c', 1), key = new T.DirectionalLight('#fff0dc', 1);
  const fx = FX.makeFx(T, { scene, cam, lights: [hemi, key], table: [-3.95, -7.62], mkCanvas, ov, box, view, fonts: null, now: () => now });
  return { scene, hemi, key, cam, fx, at: t => { now = t; fx.update(t); }, get now() { return now; } };
}
const count = scene => { let n = 0; scene.traverse(() => n++); return n; };
const P2 = { ...P, bonus: P.part, pass: P.nope };

test('🧹 연출 정리: 간판 그림판·텍스처도 풀 (연출마다 새 것 없음) · 간판·꽃종이·구름은 풀 (한 번만) · 장면 그대로', () => {
  const r = rig(), base = count(r.scene);
  const kinds = ['win', 'lose', 'part', 'nope', 'buy', 'scout', 'add'];
  r.fx.start(P.win); const pool0 = r.fx.stats().pool; assert.ok(pool0 > 0);
  r.at(3700); assert.equal(count(r.scene), base, '끝나면 장면에서 빠짐');
  for (let i = 0; i < 35; i++) {
    const o = P[kinds[i % kinds.length]], t0 = r.now + 10;
    r.at(t0); r.fx.start(o);
    assert.ok(r.fx.active); assert.equal(r.fx.stats().live, 0, '연출 중에도 새로 만든 것 없음 (풀 그림판·텍스처)');
    assert.ok(count(r.scene) > base, '간판이 장면에');
    for (let t = 0; t <= 3700; t += 33) r.at(t0 + t);
    assert.equal(r.fx.active, false, '3.6초 뒤 끝');
    assert.equal(r.fx.stats().live, 0, `새는 것 없음 (${kinds[i % kinds.length]})`);
    assert.equal(count(r.scene), base, '장면에 남는 것 없음');
    assert.equal(r.fx.stats().pool, pool0, '풀은 그대로');
  }
  const st = r.fx.stats(); assert.equal(st.made, st.freed); assert.equal(st.runs, 36);
  // 연출 도중 새 결과 → 앞 것 바로 정리
  r.fx.start(P.win); r.at(r.now + 100); r.fx.start(P.lose); r.at(r.now + 100);
  const s2 = r.fx.stats(); assert.equal(s2.own, s2.live); assert.equal(s2.live, 0, '새 것 없음');
  r.fx.clear(); assert.equal(r.fx.stats().live, 0); assert.equal(count(r.scene), base);
  r.fx.dispose(); assert.equal(count(r.scene), base); assert.equal(r.fx.stats().pool, 0);
});

test('🪧 간판 모양: WIN/BONUS 금색 + 꽃종이 46 · BUY/GO/MORE 민트 + 꽃종이 적게 26 · LOSE 기운 간판 + 구름·비 · PASS 흐린 회색 · 인스턴스 한 덩어리씩', () => {
  assert.equal(FX.SIGNLOOK.win.top, '#f6b73c'); assert.equal(FX.SIGNLOOK.bonus.top, FX.SIGNLOOK.win.top);
  assert.equal(FX.SIGNLOOK.buy.top, '#4fb892'); assert.equal(FX.SIGNLOOK.lose.top, '#8796ab'); assert.equal(FX.SIGNLOOK.pass.top, '#a7a29c');
  assert.ok(FX.FXC.confetti <= 46 && FX.FXC.confettiBuy < FX.FXC.confetti && FX.FXC.drops <= 10, '조각 적게 (아이폰 배터리)');
  assert.deepEqual(FX.CONFETTI, ['#fff3dc', '#8fd6b8', '#f39a82', '#f2c14e', '#fffdf9', '#b9e3d3'], '사무실 색');
  const r = rig();
  for (const [o, n, cf, rain] of [[P.win, 1, 46, false], [P.part, 1, 46, false], [P.buy, 1, 26, false], [P.scout, 1, 26, false], [P.add, 1, 26, false], [P.lose, 1, 0, true], [P.nope, 0, 0, false]]) {
    const t0 = r.now + 10; r.at(t0); r.fx.start(o); r.at(t0 + 1300);
    const ims = []; let cloud = 0; r.scene.traverse(x => { if (x.isInstancedMesh) ims.push(x); if (x.isMesh && x.geometry?.parameters?.radius === 0.85) cloud++; });
    const conf = ims.find(x => x.count === cf && x.instanceColor), drops = ims.find(x => !x.instanceColor);
    assert.equal(ims.length, (cf ? 1 : 0) + (rain ? 1 : 0), o.kind + (o.tag || ''));
    if (cf) assert.ok(conf, `꽃종이 ${cf}`);
    assert.equal(!!drops, rain, '비'); assert.equal(cloud, rain ? 4 : 0, '구름');
    let sign = null; r.scene.traverse(x => { if (x.isGroup && x.children[0]?.isGroup && x.children[0].children.length >= 8) sign = x; });
    assert.ok(sign, '간판'); const sway = sign.children[0];
    if (o === P.lose) assert.ok(sway.rotation.z < -0.07, 'LOSE 기울어짐'); else assert.ok(Math.abs(sway.rotation.z) < 0.06);
    void n;
  }
  // 쏙: 처음엔 작다가 넘쳤다가 1
  const q = rig(); q.fx.start(P.win); let sign = null; q.scene.traverse(x => { if (x.isGroup && x.children[0]?.isGroup) sign = x; });
  q.at(60); const s0 = sign.scale.x; q.at(300); const s1 = sign.scale.y; q.at(1500); const s2 = sign.scale.x;
  assert.ok(s0 < 0.5 * FX.SIGN.k, '작게 시작'); assert.ok(s1 > FX.SIGN.k, '늘었다'); assert.ok(Math.abs(s2 - FX.SIGN.k) < 0.02, '제 크기');
  q.at(3500); assert.ok(sign.scale.x < FX.SIGN.k * 0.6, '들어감');
  // 유리벽·책상에 안 가림: 간판은 투명 칸에서 깊이 검사 없이 · 기둥은 가림
  const mats = new Set(); sign.traverse(x => { if (x.isMesh) mats.add(x.material); });
  const top = [...mats].filter(m => m.depthTest === false); assert.ok(top.length >= 3 && top.every(m => m.transparent && m.depthWrite), '맨 위');
});

test('💡 조명 색이 잠깐 바뀌고 원래대로 · 동작 줄이기면 간판·알약만 가만히 (쏙·꽃종이·비·조명 없음)', () => {
  const r = rig(), c0 = r.hemi.color.getHex(), k0 = r.key.color.getHex();
  r.fx.start(P.win); r.at(400); assert.notEqual(r.hemi.color.getHex(), c0, '금빛'); assert.ok(r.hemi.color.b < new T.Color('#fff7ec').b, '노랗게');
  r.at(1600); assert.equal(r.hemi.color.getHex(), c0, '원래대로'); assert.equal(r.key.color.getHex(), k0);
  r.at(3700);
  r.fx.start(P.lose); r.at(r.now + 400); assert.ok(r.hemi.color.r < new T.Color('#fff7ec').r - 0.05 && r.hemi.color.b > r.hemi.color.g - 0.2, '파랑 쪽');
  r.at(r.now + 4000);
  for (const o of [P.win, P.lose, P.buy]) {
    const q = rig({ ov: fakeOv(), view: () => ({ w: 358, h: 300 }), cam: isoCam() }), c1 = q.hemi.color.getHex();
    q.fx.start(o, { reduced: true }); q.at(30);
    let sign = null, ims = 0; q.scene.traverse(x => { if (x.isGroup && x.children[0]?.isGroup) sign = x; if (x.isInstancedMesh) ims++; });
    assert.ok(q.fx.active, '간판은 보임'); assert.equal(ims, 0, '꽃종이·비 없음'); assert.equal(q.hemi.color.getHex(), c1, '조명 그대로');
    assert.ok(Math.abs(sign.scale.x - q.fx.pill.s) < 1e-6 && Math.abs(sign.scale.y - q.fx.pill.s) < 1e-6, '처음부터 제 크기 (쏙 없음)');
    const a = sign.children[0].rotation.z; q.at(900); assert.equal(sign.children[0].rotation.z, a, '흔들림 없음');
    assert.match(q.fx.pill.el.className, /\bcalm\b/, '알약도 움직임 없음');
    q.at(3700); assert.equal(q.fx.active, false, '시간 되면 들어감'); assert.equal(q.fx.stats().live, 0);
  }
});

test('🪧 알약 (HTML): 이름·금액·색 · 둘째 줄(매수 목표 · 거절 이유·점수) · 이름표 흐리게(.fxon) → 끝나면 되돌림 · 치우면 바로', () => {
  const ov = fakeOv(), box = fakeBox(), r = rig({ ov, box, view: () => ({ w: 358, h: 300 }), cam: isoCam() });
  r.fx.start(P.win);
  assert.equal(ov.kids.length, 1); const e = ov.kids[0];
  assert.match(e.className, /\bfxpill\b/); assert.match(e.className, /\bwin\b/); assert.match(e.className, /\bt-up\b/);
  assert.match(e.innerHTML, /<b class="nm">BTC<\/b><span class="am">\+1\.2% · \+3,400원<\/span>/); assert.doesNotMatch(e.innerHTML, /r2/);
  assert.equal(e.attrs['aria-hidden'], 'true', '화면 읽기는 #fx-sr 한 줄');
  assert.ok(box.cls.has('fxon'), '이름표 흐리게 · 말풍선 숨김');
  const L = parseFloat(e.style.left), Tp = parseFloat(e.style.top); assert.ok(L > 100 && L < 258 && Tp > 40 && Tp < 200, `자리 ${L},${Tp}`);
  r.at(3400); assert.ok(e.classList.contains('out'), '끝나기 전 사라짐');
  r.at(3700); assert.equal(ov.kids.length, 0, '알약 빠짐'); assert.equal(box.cls.has('fxon'), false, '이름표 되돌림');
  r.fx.start(P.buy); assert.match(ov.kids[0].innerHTML, /50,000원 · 손절 −1\.5%<\/span><\/div><div class="r2"><span class="ex">목표 \+3%<\/span><\/div>/); assert.match(ov.kids[0].className, /t-buy/);
  r.fx.start({ ...P.nope, score: '거절 맞음 62% (14건)' }, { zen: '도현' });
  assert.equal(ov.kids.length, 1, '앞 알약은 바로 치움'); const pe = ov.kids[0];
  assert.match(pe.innerHTML, /<b class="nm">솔라나<\/b><span class="am">도현 관망 · 확신 40<\/span><\/div><div class="r2"><span class="wy">과열<\/span><span class="sc">거절 맞음 62% \(14건\)<\/span><\/div>/);
  assert.match(pe.className, /\bpass\b/);
  r.fx.start({ kind: 'sell', name: '<img src=x>', pnl: -1 }); assert.doesNotMatch(ov.kids[0].innerHTML, /<img/, '이름은 글자로만');
  r.fx.start(P.lose); assert.match(ov.kids[0].className, /\blose\b.*\bt-dn\b/);
  r.fx.clear(); assert.equal(ov.kids.length, 0); assert.equal(box.cls.has('fxon'), false, '⚙ 끄면 바로 치움');
  r.fx.start(P.win); r.fx.dispose(); assert.equal(ov.kids.length, 0); assert.equal(box.cls.has('fxon'), false);
  // HTML 칸 없으면(시험·옛 3D) 알약 없이 간판만
  const q = rig(); q.fx.start(P.win); assert.equal(q.fx.pill.el, null); assert.equal(q.fx.pill.main, '+1.2% · +3,400원');
});
test('🔌 연결: main 은 popup → fxPop (3D면 줄 · 아니면 pxPop) · pxPop 그대로 · ⚙ fx3d · 동작 줄이기 · 반응 · 화면 읽기 줄', async () => {
  const m = read('app/js/main.js');
  assert.match(m, /popup: o => fxPop\(o\),/);
  assert.match(m, /function fxPop\(o\) \{ if \(fxRoute\(\{ r3: office\.r3, on: fxSet\(\) \}\) === '3d'\) \{ fxq\.push\(o\); return; \} if \(fxq\.length \|\| fxq\.busy\) fxFlush\(\); pxPop\(o\); \}/);
  assert.match(m, /function pxPop\(o\) \{ popQ\.push\(o\); if \(popQ\.length === 1\) popNext\(\); \}/, 'pxPop 그대로');
  assert.match(m, /setTimeout\(\(\) => \{ el\.remove\(\); popQ\.shift\(\); popNext\(\); \}, 3900\);/);
  assert.match(m, /mode: \(\) => frameMode\(\{ paused: office\.paused, hidden: /);
  assert.match(m, /prefers-reduced-motion: reduce/);
  assert.match(m, /r3\.fx\(o, \{ reduced: calm, zen \}\)/); assert.match(m, /zen = nameOf\(dw\('ZEN'\)\), info = fxOf\(o, \{ zen \}\)/);
  assert.match(m, /if \(!calm\) office\.react\(reactPlan\(info\.fx, \{ zen: dw\('ZEN'\)/);
  assert.match(m, /\$\('#fx-sr'\)/);
  assert.match(m, /visibilitychange', \(\) => fxq\.kick\(\)/);
  assert.match(read('app/index.html'), /<div id="fx-sr" class="srline" role="status" aria-live="polite"><\/div>/);
  assert.match(read('app/index.html'), /<select name="fx3d"><option value="true">/);
  assert.match(m, /f\.elements\.fx3d\.value = String\(c\.fx3d !== false\)/); assert.match(m, /c\.fx3d = f\.elements\.fx3d\.value !== 'false'/);
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /import \{ makeFx \} from '\.\/fx3d\.js';/);
  assert.match(o3, /const rx = seated \? o\.reaction\?\.\(k, ot\) : null;/, '걷는 중이면 반응 안 함');
  assert.match(o3, /fx: \(o, opts\) => \{ rfx\.start\(o, opts\); dirty = true; return true; \}/);
  assert.match(o3, /rfx\.dispose\(\); ro\?\.disconnect\(\);/);
  assert.match(o3, /makeFx\(T, \{ scene, cam, lights: \[hemi, key\], table: DEB_T, ov: office\.ov, box: host, view: \(\) => \(\{ w: BW, h: BH \}\) \}\)/, '🪧 알약 칸 · 이름표 카드 · 카드 크기');
  assert.doesNotMatch(o3, /FXBOARD|boardSpot|fxBoard/, '📊 결과판은 간판으로 바뀜');
  // 매매 코드는 fx3d 를 모름
  for (const f of ['engine.js', 'engine-fast.js', 'broker.js', 'codelane.js', 'chartsig.js']) assert.doesNotMatch(read('app/js/' + f), /fx3d|fxPop/, f);
  // 새 주소 없음 · 오리지널
  const fx = read('app/js/fx3d.js');
  assert.doesNotMatch(fx.replace(/\/\/.*$/gm, ''), /https?:\/\/|import\s*\(|fetch\(/);
  assert.doesNotMatch(fx, /^import /m, 'three 는 office3d 가 넘겨줌');
});

test('📦 v226.13: SW pt-v226.13 + js/fx3d.js · ⚙ fx3d 기본 켬 · README', async () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.145';$/m); assert.ok(sw.includes("'js/fx3d.js'"));
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  const S = await import('../../app/js/store.js'), U = await import('../../app/js/settingsui.js');
  assert.equal(S.DEFAULT_SETTINGS.fx3d, true); assert.equal(U.FIELDS.fx3d[0], 'base'); assert.equal(U.formDefault('fx3d'), 'true');
  const rd = read('app/README.md');
  assert.match(rd, /### 🏆 v226\.13: 3D 결과 연출/); assert.match(rd, /`js\/fx3d\.js`/); assert.match(rd, /⚙ \*\*🏆 3D 결과 연출\*\* \(기본 켬\)/);
  assert.match(rd, /v226\.13 결과 연출: 🪧 나무 간판/);
});

// ── v226.13 검사 고침 (회귀 시험) ──
test('🔁 고침4: pnl 없는 결과도 pxPop 과 같은 WIN/LOSE (o.pnl >= 0) · 금액 칸은 비움', () => {
  const px = o => o.kind !== 'buy' && o.kind !== 'nope' && o.pnl >= 0; // main.js popNext 와 같은 식
  for (const o of [{ kind: 'sell', name: 'BTC', pct: 1 }, { kind: 'sell', pnl: 'x' }, { kind: 'sell', pnl: null }, { kind: 'sell', pnl: '3400' }, { kind: 'sell', pnl: -1 }, { kind: 'sell', pnl: 0 }]) {
    assert.equal(FX.fxOf(o).fx === 'win', px(o), JSON.stringify(o));
  }
  assert.deepEqual(FX.fxOf({ kind: 'sell', name: 'BTC', pct: 1 }).card, ['LOSE… BTC', '+1%']);
  assert.doesNotThrow(() => FX.fxOf(null));
});

test('🔁 고침2: 글씨는 찌그러뜨리지 않음 (간판 글자는 같은 비율로 · 긴 이름은 …) · 큰 금액은 만 단위 · 화면 읽기 줄은 원 단위 + 목표·도현 이름', () => {
  assert.equal(FX.wonS(-1234567), '-123.5만'); assert.equal(FX.wonS(3400), '3,400'); assert.equal(FX.wonS(99999), '99,999');
  const L = FX.fxOf({ kind: 'sell', name: '비트코인캐시에이비씨디', pct: -12.34, pnl: -1234567 });
  assert.equal(L.card[1], '-12.34% · -123.5만원'); assert.equal(L.pill.main, '-12.34% · -123.5만원'); assert.match(L.sr, /-1,234,567원/);
  assert.match(FX.fxOf(P.buy).sr, /목표 \+3%/); assert.equal(FX.fxOf(P.buy).card[1], '50,000원 · 손절 −1.5%');
  const n = FX.fxOf({ ...P.nope, score: '62점' }, { zen: '도현' }); assert.match(n.sr, /^PASS 솔라나 도현 관망 · 확신 40 · 과열 · 62점$/);
  const fx = read('app/js/fx3d.js'), css = read('app/style.css');
  assert.doesNotMatch(fx, /fillText\([^)]*,[^,)]*,[^,)]*,[^)]+\)/, 'maxWidth 로 찌그러뜨리지 않음');
  assert.match(fx, /if \(w > maxW\) \{ size = size \* maxW \/ w;/, '간판 글자: 길면 같은 비율로 작게');
  assert.match(css, /\.fxpill \.nm\{[^}]*overflow:hidden;text-overflow:ellipsis/, '긴 이름은 …');
  assert.match(css, /\.fxpill \.am\{flex:none;/, '금액은 안 줄임');
  assert.match(css, /\.fxpill\{[^}]*font:800 13px\/1\.2 'PTSignRound'/, '알약 글씨 13px');
  assert.match(css, /\.fxpill \.r2\{[^}]*font-size:12px/, '둘째 줄 12px');
  assert.match(css, /\.fxpill\{[^}]*max-width:calc\(100% - 12px\)/);
});

test('🔁 고침1: 🔍 확대·작은 폰이면 간판을 같은 비율로 줄이고 화면 안으로 (HUD·🔍 단추 피함)', () => {
  assert.deepEqual(FX.signFit({ x0: 100, x1: 260, y0: 50, y1: 130, ax: 180, ay: 160 }, { w: 358, h: 300 }), { s: 1, dx: 0, dy: 0 }, '넉넉하면 그대로');
  const a = FX.signFit({ x0: -40, x1: 300, y0: 60, y1: 140, ax: 130, ay: 170 }, { w: 358, h: 300 });
  assert.equal(a.s, 1); assert.equal(a.dx, 48, '왼쪽으로 삐져나가면 오른쪽으로'); assert.equal(a.dy, 0);
  const b = FX.signFit({ x0: -100, x1: 500, y0: 10, y1: 200, ax: 200, ay: 220 }, { w: 358, h: 300 });
  assert.ok(b.s < 1 && Math.abs(b.s - 342 / 600) < 1e-9, '너무 크면 같은 비율로 줄임');
  const fitX0 = 200 + (-100 - 200) * b.s + b.dx, fitX1 = 200 + (500 - 200) * b.s + b.dx, fitY0 = 220 + (10 - 220) * b.s + b.dy;
  assert.ok(fitX0 >= 8 - 1e-9 && fitX1 <= 350 + 1e-9 && fitY0 >= 40 - 1e-9, '화면 안 · 위 HUD 아래');
  const c = FX.signFit({ x0: 100, x1: 200, y0: 200, y1: 290, ax: 150, ay: 300 }, { w: 358, h: 300 }); assert.equal(c.dy, -34, '아래 🔍 단추 피함');
  assert.deepEqual(FX.signFit(null, { w: 1, h: 1 }), { s: 1, dx: 0, dy: 0 });
  // 진짜 카메라: 전체·확대(1.6배)·많이 확대(3배) 모두 간판 네 귀퉁이가 화면 안
  for (const z of [1, 1.6, 3]) {
    const cam = isoCam(z), ov = fakeOv(), r = rig({ cam, ov, view: () => ({ w: 358, h: 300 }) });
    r.fx.start(P.lose); r.at(1600);
    let sign = null; r.scene.traverse(x => { if (x.isGroup && x.children[0]?.isGroup) sign = x; });
    sign.updateMatrixWorld(true);
    const frame = sign.children[0].children.find(m => m.geometry?.type === 'ExtrudeGeometry'); frame.geometry.computeBoundingBox();
    const bb = frame.geometry.boundingBox;
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) {
      const v = new T.Vector3(x, y, 0).applyMatrix4(frame.matrixWorld).project(cam), px = (v.x + 1) / 2 * 358, py = (1 - v.y) / 2 * 300;
      assert.ok(px >= 0 && px <= 358 && py >= 30 && py <= 300, `확대 ${z}: (${px.toFixed(0)}, ${py.toFixed(0)})`);
    }
    const p = r.fx.pill; assert.ok(p.anchor.x > 0 && p.anchor.x < 358 && p.anchor.y > 40 && p.anchor.y < 262, `알약 자리 ${z}`);
    if (z === 3) assert.ok(p.s < FX.SIGN.k, '많이 확대면 줄임'); else assert.equal(p.s, FX.SIGN.k);
    const L = parseFloat(ov.kids[0].style.left); assert.ok(L >= 6 + 105 && L <= 358 - 6 - 105, '알약도 화면 안');
    r.fx.relayout(); assert.equal(r.fx.pill.anchor.x, p.anchor.x, '다시 맞춰도 같음');
  }
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /rfx\.relayout\(\); \/\/ 🪧 🔍 확대·크기 바뀌면/);
});

test('🔁 고침3: 첫 결과 셰이더를 쉬는 때 미리 (renderer.compile 한 번) · 간판·꽃종이·구름·비 재료 다 · 장면 그대로', () => {
  const r = rig(), n0 = count(r.scene); let calls = 0, inits = 0;
  const fake = { compile: (sc) => { calls++; let im = 0, col = 0, face = 0; sc.traverseVisible(x => { if (x.isInstancedMesh) { im++; if (x.instanceColor) col++; } if (x.material?.map?.isCanvasTexture) face++; }); assert.equal(im, 2, '꽃종이·비'); assert.equal(col, 1, '꽃종이 색 (instanceColor)'); assert.ok(face >= 2, '간판 면·그림자'); }, initTexture: () => inits++ };
  assert.equal(r.fx.warm(fake), true); assert.equal(calls, 1); assert.ok(inits >= 2); assert.equal(r.fx.warmed, true);
  assert.equal(r.fx.warm(fake), false, '한 번만'); assert.equal(calls, 1);
  const st = r.fx.stats(); assert.equal(st.live, 0); assert.equal(count(r.scene), n0, '임시로 넣은 것은 뺌');
  assert.equal(FX.makeFx(T, { scene: new T.Scene(), cam: new T.OrthographicCamera(), mkCanvas }).warm(null), false);
  assert.match(read('app/js/office3d.js'), /rfx\.warm\(renderer\)/);
  // 데운 뒤 첫 연출도 같은 재료 (새 셰이더 없음)
  const mats = new Set(); r.fx.start(P.win); r.scene.traverse(x => { if (x.material) mats.add(x.material); });
  assert.ok(mats.size >= 5);
});

test('🔤 글꼴: 나눔스퀘어라운드 Bold 일부(woff2 · 40KB 아래 · LTE) · OFL 글 · 예약 이름 대신 PTSignRound · SW · @font-face · 캔버스·알약 둘 다', () => {
  const f = fs.readFileSync(new URL('../../app/fonts/PTSignRound-Bold.woff2', import.meta.url));
  assert.equal(f.subarray(0, 4).toString('latin1'), 'wOF2'); assert.ok(f.length < 40e3, `${f.length} bytes`);
  const lic = read('app/fonts/OFL-NanumSquareRound.md');
  assert.match(lic, /NAVER Corporation/); assert.match(lic, /SIL Open Font License, Version 1\.1/); assert.match(lic, /Reserved Font Name/); assert.match(lic, /PTSignRound/);
  assert.match(read('NOTICE'), /NanumSquareRound Bold .*SIL Open Font License 1\.1/);
  assert.match(read('scripts/fxfont.py'), /NanumSquareRoundB\.ttf/);
  const sw = read('app/sw.js'); assert.ok(sw.includes("'fonts/PTSignRound-Bold.woff2'"));
  for (const m of sw.matchAll(/'(fonts\/[^']+)'/g)) assert.ok(fs.existsSync(new URL('../../app/' + m[1], import.meta.url)), m[1]);
  assert.match(read('app/style.css'), /@font-face\{font-family:PTSignRound;font-weight:700 900;src:url\(fonts\/PTSignRound-Bold\.woff2\) format\('woff2'\);font-display:swap\}/);
  assert.equal(FX.FXFONT, 'PTSignRound');
  const fx = read('app/js/fx3d.js'); assert.match(fx, /fonts\.load\(FSPEC\)\.then\(\(\) => \{ if \(cur === c\) \{ drawFace/, '글꼴 받으면 간판 다시 그림');
  // 받은 글꼴이 없어도(시험·옛 폰) 그대로 그림
  const r = rig(); assert.doesNotThrow(() => r.fx.start(P.win));
  let asked = 0; const fonts = { load: () => { asked++; return Promise.resolve(); }, check: () => false };
  const q = FX.makeFx(T, { scene: new T.Scene(), cam: new T.OrthographicCamera(), mkCanvas, fonts }); q.start(P.win); assert.equal(asked, 2, '처음 + 아직이면');
});

test('🔁 고침5: 길이 바뀌면 줄에 남은 것 먼저 (순서 그대로) · ⚙ 끄면 바로 치움 · 절전에서 깨면 바로', () => {
  const c = clock(), shown = [];
  const q = new FX.FxQueue({ play: o => { shown.push('3d:' + o.n); }, now: c.now, timer: c.timer, clear: c.clear });
  q.push({ n: 1 }); q.push({ n: 2 }); q.push({ n: 3 });
  assert.deepEqual(shown, ['3d:1']);
  assert.equal(q.flush(o => shown.push('px:' + o.n)), 2); shown.push('px:4');
  assert.deepEqual(shown, ['3d:1', 'px:2', 'px:3', 'px:4']); assert.equal(q.length, 0); assert.equal(q.busy, false); assert.equal(c.n, 0, '타이머 정리');
  const m = read('app/js/main.js');
  assert.match(m, /function fxFlush\(\) \{ fxq\.flush\(pxPop\); try \{ office\.r3\?\.fxClear\?\.\(\); \}/);
  assert.match(m, /c\.fx3d = f\.elements\.fx3d\.value !== 'false'; if \(!c\.fx3d\) fxFlush\(\);/);
  assert.match(m, /office\.paused = false; fxq\.kick\(\);/);
  assert.match(m, /zen = nameOf\(dw\('ZEN'\)\), info = fxOf\(o, \{ zen \}\)/);
});

// ───────── 🪧 나무 간판 검사 고침 (verifier) ─────────
test('🔁 검사 고침 1·2: 코인 이름은 폰 글꼴 하나 (… 뒤 빈칸 없음) · PASS 둘째 줄은 이유가 먼저 줄고 점수는 통째로', () => {
  const css = read('app/style.css');
  assert.match(css, /\.fxpill \.nm\{[^}]*font-family:'Apple SD Gothic Neo','Noto Sans KR',sans-serif\}/, '이름은 PTSignRound 를 안 씀');
  assert.match(css, /\.fxpill \.r2\{display:flex;[^}]*\}/); assert.match(css, /\.fxpill \.r2 \.wy\{flex-shrink:100\}/); assert.match(css, /\.fxpill \.r2 \.sc,\.fxpill \.r2 \.ex\{flex-shrink:0\}/, '점수·목표는 안 줄임');
  assert.match(css, /\.fxpill \.r2 span\+span::before\{content:'\\a0·\\a0'\}/);
  const p = FX.fxOf({ kind: 'nope', name: '비트코인캐시에이비씨디', verdict: '회피', conf: 85, why: '거래량 너무 적고 위꼬리 긴 과열 구간', score: '거절 맞음 62% (14건)' }).pill;
  assert.equal(p.why, '거래량 너무 적고 위꼬리 긴 과열 구간'); assert.equal(p.score, '거절 맞음 62% (14건)');
  const ov = fakeOv(), r = rig({ ov, view: () => ({ w: 358, h: 300 }), cam: isoCam() }); r.fx.start({ kind: 'nope', name: 'X', why: '<b>', score: '점수' });
  const h = ov.kids[0].innerHTML; assert.match(h, /<span class="wy">&lt;b&gt;<\/span><span class="sc">점수<\/span>/, '따로 · 이스케이프');
  r.fx.clear(); r.fx.start({ kind: 'nope', name: 'X', score: '점수만' }); assert.match(ov.kids.at(-1).innerHTML, /<div class="r2"><span class="sc">점수만<\/span><\/div>/);
  assert.equal(FX.fxOf({ kind: 'sell', pnl: 1, why: '이유' }).pill.why, '', 'PASS 아니면 이유 없음');
});

test('🔁 검사 고침 3·4: 데우기는 도형도 GPU 로 (1px 가위로 한 번 그림 → 원래대로) · 그림판 3장·텍스처는 풀로 다시 씀', () => {
  const made = []; const mkC = (w, h) => { const c = { width: w, height: h, getContext: () => anyCtx() }; made.push(c); return c; };
  const scene = new T.Scene(), cam = new T.OrthographicCamera();
  const fx = FX.makeFx(T, { scene, cam, mkCanvas: mkC, fonts: null });
  const log = []; let scT = false; const S = new T.Vector4(5, 6, 7, 8);
  const ren = { compile: () => log.push('compile'), initTexture: () => {}, render: (sc) => { log.push('render:' + scT + ':' + S.toArray().join(',')); let n = 0; sc.traverse(x => { if (x.isInstancedMesh) n++; }); assert.equal(n, 2, '꽃종이·비도 같이'); },
    getScissorTest: () => scT, setScissorTest: v => { scT = v; }, getScissor: v => v.copy(S), setScissor: (x, y, w, h) => { if (x?.isVector4) S.copy(x); else S.set(x, y, w, h); } };
  assert.equal(fx.warm(ren), true);
  assert.deepEqual(log, ['compile', 'render:true:0,0,1,1'], '한 점에만'); assert.equal(scT, false, '가위 원래대로'); assert.deepEqual(S.toArray(), [5, 6, 7, 8]);
  let n0 = 0; scene.traverse(() => n0++); assert.equal(n0, 1, '장면 그대로');
  const n = made.length; assert.ok(n >= 3, '간판 면 + 글자 그림판 둘 (+ 그림자)');
  const kinds = ['win', 'lose', 'buy', 'nope', 'part', 'add'];
  for (let i = 0; i < 30; i++) fx.start(P[kinds[i % kinds.length]]);
  assert.equal(made.length, n, '연출 30번에 새 캔버스 0장');
  assert.equal(fx.stats().live, 0); fx.clear();
  fx.dispose(); assert.ok(made.filter(c => c.width === 0).length >= 3, '버릴 때 그림판 크기 0 (iOS 메모리 바로 돌려줌)');
  // 옛 renderer(가위 없음)도 그냥 compile 만
  const f2 = FX.makeFx(T, { scene: new T.Scene(), cam, mkCanvas: mkC, fonts: null }); assert.equal(f2.warm({ compile() {} }), true);
});

test('🔁 검사 고침 5: 글꼴에 빼기(U+2212 −) 자리 있음 (줄표 모양) · 만들기 스크립트에 적힘', () => {
  const f = fs.readFileSync(new URL('../../app/fonts/PTSignRound-Bold.woff2', import.meta.url)); assert.ok(f.length < 40e3);
  const py = read('scripts/fxfont.py'); assert.match(py, /t\.cmap\[0x2212\]=t\.cmap\[0x2013\]/);
  assert.match(read('app/fonts/OFL-NanumSquareRound.md'), /U\+2212/);
});
