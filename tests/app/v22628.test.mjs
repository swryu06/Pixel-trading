// v226.28 🎬 승우 결론 팝업을 다 보여 주고 다음 회의 연출 (엔진·주문·AI 는 안 기다림) · ⏸ 결론이 바뀌면 같은 코인 10분 안이라도 HOLD 다시
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const FX = await import('../../app/js/fx3d.js');
const { aceHoldPop, holdMark, holdChanged, HOLD_SIGN } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

function clock() {
  let now = 0, id = 0; const timers = new Map();
  return {
    now: () => now,
    timer: (f, ms) => { timers.set(++id, { f, at: now + ms }); return id; },
    clear: i => timers.delete(i),
    run(ms) { const end = now + ms; for (;;) { let best = null; for (const [i, t] of timers) if (t.at <= end && (!best || t.at < best[1].at)) best = [i, t]; if (!best) break; timers.delete(best[0]); now = best[1].at; best[1].f(); } now = end; },
  };
}
// main.js 와 같은 짜임: 3D 결과 줄(FxQueue) + 픽셀 팝업 줄(popQ 3.9초) → VisGate busy
function rig({ mode = () => 'render' } = {}) {
  const c = clock(), ev = [], popQ = [];
  const fxq = new FX.FxQueue({ play: o => { ev.push(`${c.now()} pop:${o.kind}`); }, mode, now: c.now, timer: c.timer, clear: c.clear });
  const pxPop = o => { popQ.push(o); ev.push(`${c.now()} px:${o.kind}`); c.timer(() => popQ.shift(), FX.FXC.dur); };
  const vis = new FX.VisGate({ busy: () => popQ.length > 0 || (fxq.busy && !fxq.waiting), now: c.now, timer: c.timer, clear: c.clear });
  return { c, ev, fxq, pxPop, vis, popQ };
}
const hold = { kind: 'hold', name: '리플', conf: 55, by: '승우', why: '추세 약함 · 🔁 바로 재회의' };

test('🎬 3D: ⏸ HOLD 간판이 다 끝난 뒤에 다음 회의 연출(회의 끝 자리로·모임·말풍선) · 순서 그대로', () => {
  const { c, ev, fxq, vis } = rig();
  fxq.push(hold); // 승우 결론 → 간판 3.9초
  vis.run(() => ev.push(`${c.now()} endMeeting`)); // 회의 끝 (finally stage -1)
  c.run(1200);
  vis.run(() => ev.push(`${c.now()} surge`)); vis.run(() => ev.push(`${c.now()} busy:BULL`)); vis.run(() => ev.push(`${c.now()} gather`)); // 🔁 바로 재회의 시작 (⚡ 반짝 · 회의실로 · 모임)
  assert.equal(vis.length, 4, '간판이 보이는 동안은 줄에서 기다림');
  c.run(2600); assert.equal(vis.length, 4, '3.8초: 아직 간판');
  c.run(400);
  assert.equal(vis.length, 0);
  const vs = ev.filter(x => !/pop:/.test(x));
  assert.deepEqual(vs.map(x => x.split(' ')[1]), ['endMeeting', 'surge', 'busy:BULL', 'gather'], '들어온 순서');
  assert.ok(vs.every(x => +x.split(' ')[0] >= FX.FXC.dur), `모두 간판 끝(3.9초) 뒤: ${vs.join(' | ')}`);
  assert.ok(vs.every(x => +x.split(' ')[0] <= FX.FXC.dur + 200), '끝나면 곧바로 (0.2초 안)');
  // 팝업이 없으면 예전과 똑같이 그 자리에서 (돌려주는 값·오류 그대로)
  let now1 = false; assert.equal(vis.run(() => { now1 = true; return 7; }), 7); assert.ok(now1);
  assert.throws(() => vis.run(() => { throw new Error('예전처럼 오류도 그대로'); }), /예전처럼/);
});

test('🎬 픽셀 팝업(pxPop)도 같음 · 팝업이 안 끝나도 최대 팝업 길이(3.9초)만 기다림', () => {
  const { c, ev, pxPop, vis } = rig();
  pxPop(hold); c.run(500);
  vis.run(() => ev.push(`${c.now()} busy`));
  c.run(3300); assert.equal(vis.length, 1, '3.8초 동안 기다림');
  c.run(300); assert.equal(vis.length, 0); assert.ok(+ev.at(-1).split(' ')[0] >= FX.FXC.dur);
  // 팝업이 계속 이어져도(결과 여러 개) 첫 대기부터 maxMs 뒤엔 그림을 보여 줌
  const g = new FX.VisGate({ busy: () => true, now: c.now, timer: c.timer, clear: c.clear }); let at = -1; const t0 = c.now();
  g.run(() => { at = c.now(); }); c.run(10000);
  assert.ok(at - t0 >= FX.FXC.dur && at - t0 <= FX.FXC.dur + 200, `최대 ~4초: ${at - t0}`);
  assert.equal(FX.FXC.dur, 3900);
});

test('🎬 로직은 안 기다림: run 은 바로 돌아옴 · 엔진 쪽(대화 기록·결과·팝업·주문)은 줄을 안 탐 · 절전 줄은 예전 그대로', () => {
  const { c, fxq, vis } = rig();
  fxq.push(hold);
  const logic = []; let r;
  const t = c.now(); r = vis.run(() => logic.push('visual')); logic.push('order'); logic.push('ai');
  assert.equal(r, undefined, '기다리면 undefined'); assert.equal(c.now(), t, '시간이 안 흐름 (동기)');
  assert.deepEqual(logic, ['order', 'ai'], '그림만 뒤로');
  assert.ok(!(r instanceof Promise));
  // 💤 절전(stop)으로 기다리는 줄은 '보이는 팝업'이 아님 → 그림 바로 (fxRank 규칙 그대로)
  const z = rig({ mode: () => 'stop' }); z.fxq.push(hold); let ran = false; z.vis.run(() => { ran = true; }); assert.ok(ran, '절전 중엔 바로');
  assert.equal(z.fxq.waiting, true);
  // main.js: 엔진이 기다릴 일이 없는 것만 그림 줄로 (pushLog·result·popup·alert 는 바로)
  const m = read('app/js/main.js');
  assert.match(m, /import \{ FxQueue, fxOf, reactPlan, fxRoute, VisGate, VIS_FNS \} from '\.\/fx3d\.js';/);
  assert.match(m, /const vis = new VisGate\(\{ busy: \(\) => popQ\.length > 0 \|\| \(fxq\.busy && !fxq\.waiting\) \}\);/);
  assert.match(m, /for \(const k of VIS_FNS\) \{ const f = office\[k\]; if \(typeof f === 'function'\) office\[k\] = \(\.\.\.a\) => vis\.run\(\(\) => f\.apply\(office, a\)\); \}/, '사무실 그림 함수만 감쌈');
  assert.deepEqual(FX.VIS_FNS, ['setBusy', 'endMeeting', 'gather', 'carry', 'toss', 'sellMeeting', 'consensus']);
  assert.ok(!FX.VIS_FNS.some(k => ['say', 'showBubble', 'burst', 'alert', 'react', 'setLevels', 'use3d', 'drop3d'].includes(k)), '말풍선·결과 반짝·알림·팝업 반응은 바로');
  assert.match(m, /say: \(who, text\) => \{ text = koNames\(text\); office\.say\(who, redact\(text\)\); pushLog\(who, text\);/, '대화 기록(pushLog)은 바로');
  assert.match(m, /if \(kind === 'surge'\) vis\.run\(go\); else go\(\);/, '⚡ 앞당긴 회의 반짝만 줄 · 매수 반짝은 바로');
  assert.match(m, /popup: o => fxPop\(o\),/, '팝업 자체는 줄 안 탐');
  assert.doesNotMatch(m, /(result|alert|log|note|popup): [^\n]*vis\.run/, '결과·알림·기록은 바로');
  // 감싼 함수: 팝업이 없으면 this·돌려주는 값 그대로 · 팝업 중이면 undefined (Office.consensus 는 원래 undefined → ui.consensus 의 floorCoin 은 예전처럼 늘)
  { let on = false; const office = { n: 0, consensus() { this.n++; return 'x'; } }, g = new FX.VisGate({ busy: () => on }); for (const k of FX.VIS_FNS) { const f = office[k]; if (typeof f === 'function') office[k] = (...a) => g.run(() => f.apply(office, a)); }
    assert.equal(office.consensus({}), 'x'); assert.equal(office.n, 1, 'this 그대로'); on = true; assert.equal(office.consensus({}), undefined); assert.equal(office.n, 1); g.flush(); assert.equal(office.n, 2); }
  // 엔진은 ui 함수를 기다리지 않음 (반환값 안 씀)
  const e = read('app/js/engine.js');
  assert.doesNotMatch(e, /await this\.ui\.(say|busy|stage|gather|toss|popup|sellMeet|consensus|fx)\b/);
});

test('🎬 말풍선·대화 기록은 줄을 안 탐 (팝업을 안 가림) · Office.consensus 는 원래 값을 안 돌려줌', async () => {
  const o = read('app/js/office.js');
  assert.match(o, /  consensus\(c\) \{\n    if \(!c \|\| !Number\.isFinite\(\+c\.ev\)\) \{ this\.cn = null; return; \}/);
  assert.ok(!FX.VIS_FNS.includes('say'));
  const css = read('app/style.css');
  assert.match(css, /\.pxpop\{[^}]*z-index:5/); assert.match(css, /\.bubble\{[^}]*z-index:2\}/); assert.match(css, /\.officebox\.fxon #overlay \.bubble\{opacity:0!important/);
});

test('🎬 그림 함수가 던져도 줄은 계속 · flush 는 남은 것을 순서대로', () => {
  const { c, fxq, vis } = rig(); fxq.push(hold);
  const seen = []; vis.run(() => { throw new Error('그림'); }); vis.run(() => seen.push(1)); vis.run(() => seen.push(2));
  c.run(5000); assert.deepEqual(seen, [1, 2]); assert.equal(vis.ran, 3);
  fxq.push(hold); vis.run(() => seen.push(3)); assert.equal(vis.flush(), 1); assert.deepEqual(seen, [1, 2, 3]);
});

const aceR = (m, conf, summary, rc = []) => ({ reason: 'ace', decision: 'HOLD', market: m, name: '코인' + m, ace: { decision: 'HOLD', confidence: conf, summary, risk_codes: rc } });

test('⏸ 같은 코인 10분 안: 결론이 같으면 안 띄움 · 확신 10%p 이상 차이나 이유가 다르면 다시', () => {
  const now = 1e12, last = {};
  const a = aceHoldPop(aceR('KRW-A', 55, '추세가 약함.'), { now, last, remeet: 'KRW-A', who: '승우' });
  assert.equal(a.pop.why, '추세가 약함 · 🔁 바로 재회의');
  holdMark(last, a, now);
  assert.deepEqual(last['KRW-A'], { at: now, conf: 55, why: '추세가 약함' }, "기억: 시각·확신·이유 ('🔁 바로 재회의' 꼬리 빼고)");
  const t = now + 40e3; // 🔁 바로 재회의 결론 (40초 뒤)
  assert.equal(aceHoldPop(aceR('KRW-A', 55, '추세가 약함.'), { now: t, last }), null, '같은 결론 → 안 띄움');
  assert.equal(aceHoldPop(aceR('KRW-A', 60, '추세가 약함.'), { now: t, last }), null, '확신 5%p 차이 → 같은 결론');
  assert.equal(aceHoldPop(aceR('KRW-A', 46, '추세가 약함.'), { now: t, last }), null, '9%p 차이 → 같은 결론');
  const c1 = aceHoldPop(aceR('KRW-A', 45, '추세가 약함.'), { now: t, last }); assert.ok(c1, '확신 10%p 차이 → 다시'); assert.equal(c1.pop.conf, 45);
  assert.ok(aceHoldPop(aceR('KRW-A', 70, '추세가 약함.'), { now: t, last }), '+15%p 도 다시');
  const c2 = aceHoldPop(aceR('KRW-A', 55, '호가가 얇아 위험.'), { now: t, last }); assert.ok(c2, '짧은 이유가 다름 → 다시'); assert.equal(c2.pop.why, '호가가 얇아 위험');
  const c3 = aceHoldPop(aceR('KRW-A', 55, '추세가 약함.', ['thin_book']), { now: t, last }); assert.ok(c3, '리스크 코드가 생김 → 다시'); assert.equal(c3.pop.why, '호가 얇음·밀림 큼');
  assert.equal(aceHoldPop(aceR('KRW-A', 55, '추세가 약함.'), { now: t, last, remeet: 'KRW-A' }), null, "'🔁 바로 재회의' 꼬리만 다른 건 같은 결론");
  // 다시 띄우면 그 결론이 새 기준 → 같은 결론 반복은 또 막음
  holdMark(last, c2, t);
  assert.equal(aceHoldPop(aceR('KRW-A', 55, '호가가 얇아 위험.'), { now: t + 60e3, last }), null);
  assert.ok(aceHoldPop(aceR('KRW-A', 55, '추세가 약함.'), { now: t + 60e3, last }), '이유가 다시 바뀌면 다시');
  // 10분 지나면 같은 결론도 다시 (예전 규칙 그대로)
  assert.ok(aceHoldPop(aceR('KRW-A', 55, '호가가 얇아 위험.'), { now: t + HOLD_SIGN.gapMin * 60e3, last }));
  // 예전 숫자 기억(시각만)은 같은 결론으로 봄 (예전처럼 10분 막음)
  assert.equal(aceHoldPop(aceR('KRW-B', 10, '아무 말.'), { now, last: { 'KRW-B': now - 60e3 } }), null);
  assert.equal(HOLD_SIGN.confGap, 10); assert.equal(HOLD_SIGN.gapMin, 10);
  // 확신 숫자가 한쪽만 있으면 바뀐 것
  assert.equal(holdChanged({ at: 1, conf: null, why: 'x' }, 50, 'x'), true);
  assert.equal(holdChanged({ at: 1, conf: null, why: 'x' }, null, 'x'), false);
  assert.equal(holdChanged({ at: 1 }, 50, 'y'), false, '예전 기억');
});

test('⏸ 기억은 메모리·작게: 10분 지난 코인은 지움 · 최대 HOLD_SIGN.max 코인 (오래된 것부터)', () => {
  const last = {}, t0 = 1e12;
  for (let i = 0; i < 200; i++) holdMark(last, { market: `KRW-C${i}`, pop: { kind: 'hold', conf: i % 100, why: 'w' } }, t0 + i * 1000);
  assert.equal(Object.keys(last).length, HOLD_SIGN.max); assert.ok(HOLD_SIGN.max <= 50);
  assert.ok('KRW-C199' in last && !('KRW-C0' in last), '오래된 것부터 빠짐');
  holdMark(last, { market: 'KRW-Z', pop: { kind: 'hold', conf: 1 } }, t0 + 200e3 + HOLD_SIGN.gapMin * 60e3);
  assert.deepEqual(Object.keys(last), ['KRW-Z'], '10분 지난 것은 지움');
  last['KRW-OLD'] = t0; holdMark(last, { market: 'KRW-Y', pop: { kind: 'hold' } }, t0 + 30 * 60e3);
  assert.ok(!('KRW-OLD' in last), '예전 숫자 기억도 지움');
  assert.equal(holdMark(null, { market: 'x' }), null); assert.deepEqual(holdMark({}, null), {});
  // 엔진: 띄운 간판을 holdMark 로 기억 (매매 흐름은 그대로)
  const e = read('app/js/engine.js');
  assert.match(e, /if \(hp\) \{ holdMark\(this\.holdAt, hp, Date\.now\(\)\); this\.ui\.popup\?\.\(hp\.pop\); \}/);
  assert.doesNotMatch(e, /this\.holdAt\[hp\.market\] = Date\.now\(\)/);
});

test('🆕 버전 v226.28', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.123';$/m);
  assert.match(read('app/js/update.js'), /export const APP_V = 'v228\.123';/);
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/fx3d.js'") && sw.includes("'js/main.js'") && sw.includes("'js/engine.js'"));
  assert.match(read('app/README.md'), /v226\.28/);
});
