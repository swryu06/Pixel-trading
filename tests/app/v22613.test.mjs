// 🏆 v226.13 3D 결과 연출: 차례 줄(한 번에 하나·같은 순서·절전 처리) · 3D/픽셀 길 · 결과 → 연출 종류 · ⚙ 켬/끔 · 동작 줄이기 · 정리(새는 것 없음)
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

test('🎯 결과 내용 → 연출 종류 · 큰 글자 · 색 (pxPop 과 같은 기준) · 결과판 두 줄', () => {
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

// three 연출 엔진 (진짜 three · 가짜 캔버스)
const anyCtx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? s => ({ width: String(s).length * 50 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const mkCanvas = (w, h) => ({ width: w, height: h, getContext: () => anyCtx() });
function rig() {
  let now = 0;
  const scene = new T.Scene(), hemi = new T.HemisphereLight('#fff7ec', '#b9a58c', 1), key = new T.DirectionalLight('#fff0dc', 1), cam = new T.OrthographicCamera();
  const fx = FX.makeFx(T, { scene, cam, lights: [hemi, key], table: [-3.95, -7.62], board: { x: 6.2, y: 6.4, z: -10.2, w: 8, floor: 3.1 }, mkCanvas, now: () => now });
  return { scene, hemi, key, fx, at: t => { now = t; fx.update(t); }, get now() { return now; } };
}
const count = scene => { let n = 0; scene.traverse(() => n++); return n; };

test('🧹 연출 정리: 연출마다 만든 것(글자 그림·재료·인스턴스)은 끝나면 전부 dispose · 도형은 한 번만 (풀) · 장면 그대로', () => {
  const r = rig(), base0 = count(r.scene);
  const kinds = ['win', 'lose', 'part', 'nope', 'buy', 'scout'];
  r.fx.start(P.win); const pool0 = r.fx.stats().pool; assert.ok(pool0 > 0);
  r.at(3700); const base = count(r.scene); // 결과판은 처음 한 번 생김 (계속 씀)
  for (let i = 0; i < 30; i++) {
    const o = P[kinds[i % kinds.length]], t0 = r.now + 10;
    r.at(t0); r.fx.start(o);
    assert.ok(r.fx.active); assert.ok(r.fx.stats().live > 0, '연출 중엔 만든 것이 있음');
    for (let t = 0; t <= 3700; t += 33) r.at(t0 + t);
    assert.equal(r.fx.active, false, '3.6초 뒤 끝');
    assert.equal(r.fx.stats().live, 0, `새는 것 없음 (${kinds[i % kinds.length]})`);
    assert.equal(count(r.scene), base, '장면에 남는 것 없음');
    assert.equal(r.fx.stats().pool, pool0, '풀 도형은 그대로');
  }
  const st = r.fx.stats(); assert.equal(st.made, st.freed); assert.equal(st.runs, 31);
  assert.ok(base >= base0);
  // 연출 도중 새 결과 → 앞 것 바로 정리
  r.fx.start(P.win); r.at(r.now + 100); r.fx.start(P.lose); r.at(r.now + 100);
  const s2 = r.fx.stats(); assert.equal(s2.own, s2.live); assert.ok(s2.live <= 8, '하나만 살아 있음');
  r.fx.clear(); assert.equal(r.fx.stats().live, 0);
  r.fx.dispose(); assert.equal(count(r.scene), base0, 'dispose 하면 결과판도 빠짐'); assert.equal(r.fx.stats().pool, 0);
});

test('🪙 조각 수 적게 (아이폰 배터리): 동전 ≤10 · 별 ≤8 · 빗방울 ≤10 · 반짝이 ≤12 · 인스턴스 한 덩어리씩', () => {
  assert.ok(FX.FXC.coins <= 10 && FX.FXC.stars <= 8 && FX.FXC.drops <= 10 && FX.FXC.sparks <= 12);
  const r = rig();
  for (const [o, want] of [[P.win, 2], [P.lose, 1], [P.part, 1], [P.nope, 0], [P.buy, 0]]) {
    r.fx.start(o); r.at(r.now + 500);
    let n = 0; r.scene.traverse(x => { if (x.isInstancedMesh) n++; });
    assert.equal(n, want, o.kind);
  }
});

test('💡 조명 색이 잠깐 바뀌고 원래대로 · 📊 결과판 20초 보였다가 들어감 · 동작 줄이기면 결과판만', () => {
  const r = rig(), c0 = r.hemi.color.getHex(), k0 = r.key.color.getHex();
  r.fx.start(P.win); r.at(400); assert.notEqual(r.hemi.color.getHex(), c0, '금빛'); assert.ok(r.hemi.color.b < new T.Color('#fff7ec').b, '노랗게');
  r.at(1600); assert.equal(r.hemi.color.getHex(), c0, '원래대로'); assert.equal(r.key.color.getHex(), k0);
  r.at(3000); assert.equal(r.fx.boardOn, true, '결과판 보임');
  r.at(20500); assert.equal(r.fx.boardOn, false, '20초 뒤 들어감');
  r.fx.start(P.lose); r.at(r.now + 400); assert.ok(r.hemi.color.r < new T.Color('#fff7ec').r - 0.05 && r.hemi.color.b > r.hemi.color.g - 0.2, '파랑 쪽');
  r.at(r.now + 4000);
  const q = rig(), c1 = q.hemi.color.getHex();
  q.fx.start(P.win, { reduced: true }); q.at(300);
  assert.equal(q.fx.active, false, '동작 줄이기: 글자·조각 없음'); assert.equal(q.fx.stats().live, 0); assert.equal(q.hemi.color.getHex(), c1, '조명 그대로'); assert.equal(q.fx.boardOn, true, '결과판만');
});

test('🔌 연결: main 은 popup → fxPop (3D면 줄 · 아니면 pxPop) · pxPop 그대로 · ⚙ fx3d · 동작 줄이기 · 반응 · 화면 읽기 줄', async () => {
  const m = read('app/js/main.js');
  assert.match(m, /popup: o => fxPop\(o\),/);
  assert.match(m, /function fxPop\(o\) \{ if \(fxRoute\(\{ r3: office\.r3, on: fxSet\(\) \}\) === '3d'\) \{ fxq\.push\(o\); return; \} if \(fxq\.length \|\| fxq\.busy\) fxFlush\(\); pxPop\(o\); \}/);
  assert.match(m, /function pxPop\(o\) \{ popQ\.push\(o\); if \(popQ\.length === 1\) popNext\(\); \}/, 'pxPop 그대로');
  assert.match(m, /setTimeout\(\(\) => \{ el\.remove\(\); popQ\.shift\(\); popNext\(\); \}, 3900\);/);
  assert.match(m, /mode: \(\) => frameMode\(\{ paused: office\.paused, hidden: /);
  assert.match(m, /prefers-reduced-motion: reduce/);
  assert.match(m, /r3\.fx\(o, \{ reduced: calm \}\)/);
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
  // 매매 코드는 fx3d 를 모름
  for (const f of ['engine.js', 'engine-fast.js', 'broker.js', 'codelane.js', 'chartsig.js']) assert.doesNotMatch(read('app/js/' + f), /fx3d|fxPop/, f);
  // 새 주소 없음 · 오리지널
  const fx = read('app/js/fx3d.js');
  assert.doesNotMatch(fx.replace(/\/\/.*$/gm, ''), /https?:\/\/|import\s*\(|fetch\(/);
  assert.doesNotMatch(fx, /^import /m, 'three 는 office3d 가 넘겨줌');
});

test('📦 v226.13: SW pt-v226.13 + js/fx3d.js · ⚙ fx3d 기본 켬 · README', async () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v226.13';$/m); assert.ok(sw.includes("'js/fx3d.js'"));
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  const S = await import('../../app/js/store.js'), U = await import('../../app/js/settingsui.js');
  assert.equal(S.DEFAULT_SETTINGS.fx3d, true); assert.equal(U.FIELDS.fx3d[0], 'base'); assert.equal(U.formDefault('fx3d'), 'true');
  const rd = read('app/README.md');
  assert.match(rd, /### 🏆 v226\.13: 3D 결과 연출/); assert.match(rd, /`js\/fx3d\.js`/); assert.match(rd, /⚙ \*\*🏆 3D 결과 연출\*\* \(기본 켬\)/);
});

// ── v226.13 검사 고침 (회귀 시험) ──
test('🔁 고침4: pnl 없는 결과도 pxPop 과 같은 WIN/LOSE (o.pnl >= 0) · 결과판 금액 칸은 비움', () => {
  const px = o => o.kind !== 'buy' && o.kind !== 'nope' && o.pnl >= 0; // main.js popNext 와 같은 식
  for (const o of [{ kind: 'sell', name: 'BTC', pct: 1 }, { kind: 'sell', pnl: 'x' }, { kind: 'sell', pnl: null }, { kind: 'sell', pnl: '3400' }, { kind: 'sell', pnl: -1 }, { kind: 'sell', pnl: 0 }]) {
    assert.equal(FX.fxOf(o).fx === 'win', px(o), JSON.stringify(o));
  }
  assert.deepEqual(FX.fxOf({ kind: 'sell', name: 'BTC', pct: 1 }).card, ['LOSE… BTC', '+1%']);
  assert.doesNotThrow(() => FX.fxOf(null));
});

test('🔁 고침2: 결과판 글씨는 찌그러뜨리지 않음 (줄이다가 … ) · 큰 금액은 만 단위 · 화면 읽기 줄은 원 단위 + 목표·도현 이름', () => {
  const meas = (t, z) => [...t].length * z * 0.6;
  const a = FX.fitText(meas, '-12.34% · -123.5만원', 66, 44, 476); assert.ok(meas(a.text, a.size) <= 476); assert.ok(a.size >= 44);
  const b = FX.fitText(meas, 'LOSE… 비트코인캐시에이비씨디가나다라', 70, 44, 476); assert.equal(b.size, 44); assert.match(b.text, /…$/); assert.ok(meas(b.text, b.size) <= 476);
  const c = FX.fitText(meas, 'WIN! BTC', 70, 44, 476); assert.deepEqual(c, { size: 70, text: 'WIN! BTC' });
  assert.equal(FX.wonS(-1234567), '-123.5만'); assert.equal(FX.wonS(3400), '3,400'); assert.equal(FX.wonS(99999), '99,999');
  const L = FX.fxOf({ kind: 'sell', name: '비트코인캐시에이비씨디', pct: -12.34, pnl: -1234567 });
  assert.equal(L.card[1], '-12.34% · -123.5만원'); assert.match(L.sr, /-1,234,567원/);
  assert.match(FX.fxOf(P.buy).sr, /목표 \+3%/); assert.equal(FX.fxOf(P.buy).card[1], '50,000원 · 손절 −1.5%');
  const n = FX.fxOf({ ...P.nope, score: '62점' }, { zen: '도현' }); assert.match(n.sr, /^PASS 솔라나 도현 관망 · 확신 40 · 과열 · 62점$/);
  // 결과판에 실제로 그린 줄: 폭 476 안 · 최소 44px
  const r = rig(); r.fx.start({ kind: 'sell', name: '비트코인캐시에이비씨디', pct: -12.34, pnl: -1234567 });
  const ls = r.fx.boardLines; assert.equal(ls.length, 2); for (const l of ls) assert.ok(l.size >= 44 && [...l.text].length * 5 <= 476);
  assert.doesNotMatch(read('app/js/fx3d.js'), /fillText\([^)]*, 4[0-9]{2}\)/, 'maxWidth 로 찌그러뜨리지 않음');
});

test('🔁 고침1: 🔍 확대면 결과판을 화면 안(오른쪽 위)으로 옮기고 맨 위에 · 전체 보기면 벽 자리로', () => {
  const r = rig(); r.fx.start(P.win); r.at(500);
  let g = null; r.scene.traverse(x => { if (x.isGroup && x.children.some(m => m.material?.map?.isCanvasTexture) && x.position.x === 6.2) g = x; });
  assert.ok(g, '결과판'); const legs = () => g.children.filter(m => m.geometry?.parameters?.height > 0 && m.geometry.parameters.width < 0.2);
  r.fx.place({ x: 1, y: 2, z: 3, pin: true });
  assert.deepEqual(g.position.toArray(), [1, 2, 3]); assert.ok(legs().every(m => !m.visible), '다리 숨김');
  assert.ok(g.children.filter(m => m.visible).every(m => m.material.depthTest === false && m.renderOrder >= 30), '맨 위');
  r.fx.place(null); assert.deepEqual(g.position.toArray(), [6.2, 6.4, -10.2]); assert.ok(legs().every(m => m.visible)); assert.ok(g.children.every(m => m.material.depthTest !== false));
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /rfx\.place\(boardSpot\(\)\)/); assert.match(o3, /if \(!\(zoom > 1\) \|\| !BW \|\| !BH\) return null;/);
});

test('🔁 고침3: 첫 결과 셰이더를 쉬는 때 미리 (renderer.compile 한 번) · 장면·세는 것 그대로', () => {
  const r = rig(), n0 = count(r.scene); let calls = 0, inits = 0;
  const fake = { compile: (sc, cm) => { calls++; let im = 0, vis = 0; sc.traverseVisible(x => { if (x.isInstancedMesh) im++; if (x.material?.map?.isCanvasTexture) vis++; }); assert.ok(im >= 4, '인스턴스 재료도'); assert.ok(vis >= 2, '글자·결과판'); }, initTexture: () => inits++ };
  assert.equal(r.fx.warm(fake), true); assert.equal(calls, 1); assert.ok(inits >= 2); assert.equal(r.fx.warmed, true);
  assert.equal(r.fx.warm(fake), false, '한 번만'); assert.equal(calls, 1);
  const st = r.fx.stats(); assert.equal(st.live, 0); assert.equal(st.board, false, '결과판은 숨긴 채'); assert.ok(count(r.scene) > n0 - 1);
  let tmpLeft = 0; r.scene.traverse(x => { if (x.isInstancedMesh) tmpLeft++; }); assert.equal(tmpLeft, 0, '임시 조각은 뺌');
  assert.equal(FX.makeFx(T, { scene: new T.Scene(), cam: new T.OrthographicCamera(), mkCanvas }).warm(null), false);
  assert.match(read('app/js/office3d.js'), /rfx\.warm\(renderer\)/);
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
  assert.match(m, /fxOf\(o, \{ zen: nameOf\(dw\('ZEN'\)\) \}\)/);
});
