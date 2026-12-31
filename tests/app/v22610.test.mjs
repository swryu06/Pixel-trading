// v226.10: 🕛 자정 날짜 계산 (한국 날짜 하나로 · 자정 넘어 끝난 일은 오늘 칸) + 💬 말풍선이 화이트보드를 가리던 것
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const read = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const HOUR = 3600e3, DAY = 86400e3;
// 한국 시각 → ms (YYYY-MM-DDTHH:MM)
const kst = s => Date.parse(s + ':00+09:00');

// ── 가짜 DOM (office.js · 누르기 처리기 받아 둠) ──
function fakeCtx() { return { save() {}, restore() {}, setTransform() {}, measureText: s => ({ width: [...String(s)].length * 5 }), set font(v) {}, fillRect() {}, fillText() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, rect() {}, clip() {} }; }
function el() {
  const cls = new Set(), on = {};
  return {
    on, width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, scrollHeight: 10, clientHeight: 10, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: (c, v) => ((v ?? !cls.has(c)) ? cls.add(c) : cls.delete(c)) },
    appendChild: k => k, remove() {}, addEventListener: (t, f) => { on[t] = f; }, querySelector: () => null, closest: () => null,
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 10, top: 20 }),
  };
}
globalThis.document ||= { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame ||= () => 1;
globalThis.cancelAnimationFrame ||= () => {};
{ const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { const t = st(f, ms); t.unref?.(); return t; }; }

const SC = await import('../../app/js/schedule.js');
const NW = await import('../../app/js/newswatch.js');
const X = await import('../../app/js/desktechx.js');
const J = await import('../../app/js/journal.js');
const OF = await import('../../app/js/office.js');
const { Engine } = await import('../../app/js/engine.js');

test('🕛 kstDay: 한국 날짜는 한국 자정(= UTC 15:00)에 바뀜 · UTC 자정(한국 09:00)엔 안 바뀜 · ISO 글자도', () => {
  assert.equal(SC.kstDay(kst('2026-12-24T23:30')), '2026-12-24');
  assert.equal(SC.kstDay(kst('2026-12-24T23:59')), '2026-12-24');
  assert.equal(SC.kstDay(kst('2026-12-25T00:00')), '2026-12-25');
  assert.equal(SC.kstDay(kst('2026-12-25T00:05')), '2026-12-25');
  assert.equal(SC.kstDay(Date.parse('2026-12-25T00:00:00Z')), '2026-12-25', 'UTC 자정 = 한국 09:00 → 같은 날');
  assert.equal(SC.kstDay(Date.parse('2026-12-24T23:59:59Z')), '2026-12-25', 'UTC 로는 24일이지만 한국은 25일 아침');
  assert.equal(SC.kstDay('2026-12-24T16:00:00.000Z'), '2026-12-25', 'ISO 글자 (백업 이름 · 매매 기록 at)');
  assert.equal(SC.kstDay('엉터리'), '');
  // schedule.kstParts 와 같은 날짜
  for (const s of ['2026-12-24T23:30', '2026-12-24T23:59', '2026-12-25T00:00', '2026-12-25T00:05', '2026-12-25T09:00']) assert.equal(SC.kstDay(kst(s)), SC.kstParts(new Date(kst(s))).date, s);
});

test('🕛 뉴스 관문: 하루 한 번 확인은 한국 날짜 기준 (23:30 → 00:30 은 다음 날 · 00:05 → 08:59 는 같은 날)', () => {
  const ev = (i, at) => ({ m: `KRW-C${i}`, at, n30: i % 2 ? 0.3 : 0.1, s: '호재', sc: 1, k: 'listing', t: 'x' });
  const good = Array.from({ length: 20 }, (_, i) => ev(i, kst('2026-11-01T12:00') + i * DAY));
  const g1 = NW.newsGate(good, null, kst('2026-12-24T23:30'));
  assert.equal(g1.seen, '2026-12-24'); assert.equal(g1.up, 1);
  const g2 = NW.newsGate(good, NW.gateSave(g1), kst('2026-12-25T00:30'));
  assert.equal(g2.on, true, '자정 넘음 = 새 날짜 → 두 번째 확인');
  const h1 = NW.newsGate(good, null, kst('2026-12-25T00:05'));
  assert.equal(NW.newsGate(good, NW.gateSave(h1), kst('2026-12-25T08:59')).on, false, 'UTC 날짜가 바뀌는 9시 전 · 같은 한국 날짜');
  // 묶음 날짜: 23:50 과 00:10 은 다른 날
  assert.equal(NW.newsDays([ev(1, kst('2026-12-24T23:50')), ev(2, kst('2026-12-25T00:10'))]).B, 2);
  assert.equal(NW.newsDays([ev(1, kst('2026-12-25T00:10')), ev(2, kst('2026-12-25T08:50'))]).B, 1);
});

test('🕛 다인 감사 날짜 수: 한국 날짜로 셈 (자정 앞뒤 20분은 2일 · 한국 0시~9시는 하루)', () => {
  const row = t => ({ t, m: 'KRW-A', net: -0.3, fill: 1, dn: 'N' });
  assert.equal(X.dnStat([row(kst('2026-12-24T23:50')), row(kst('2026-12-25T00:10'))]).days, 2);
  assert.equal(X.dnStat([row(kst('2026-12-25T00:10')), row(kst('2026-12-25T08:50'))]).days, 1);
});

function engine(date) {
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.st.positions = []; e.st.day = { date: '2026-12-24', trades: 3, realized: -5000, aiKRW: 29000, startEquity: 1e6, blocked: '' };
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1439, kst: { date: date.d, min: 0 } });
  return e;
}
test('🕛 엔진 하루 칸: 자정 넘어 더하는 숫자(매수 횟수·실현 손익)는 먼저 날짜를 넘긴 뒤 오늘 칸에', () => {
  const date = { d: '2026-12-24' }, e = engine(date);
  e.dayNow().trades += 1; assert.equal(e.st.day.trades, 4, '같은 날은 그대로');
  date.d = '2026-12-25'; // 23:59:50 에 시작한 회의가 00:00:20 에 매수 체결
  e.dayNow().trades += 1;
  assert.equal(e.st.day.date, '2026-12-25'); assert.equal(e.st.day.trades, 1, '오늘 첫 매수 (어제 칸에 더했다가 다음 틱에 지워지던 것)');
  assert.equal(e.st.day.aiKRW, 0, '어제 AI 비용은 오늘 예산에 안 넘어옴');
  e.dayNow().realized += 1200; assert.equal(e.st.day.realized, 1200);
  e.rollDay(); assert.equal(e.st.day.trades, 1, '같은 날 다시 불러도 안 지움');
});

test('🕛 연결: AI 비용·매도·빠른 손절·코드 매수는 더하기 전에 날짜를 넘김 · 결산은 근무가 있던 날짜', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /this\.rollDay\(\); \/\/ 🕛 v226\.10 자정 넘어 끝난 회의[^\n]*\n\s*this\.st\.day\.aiKRW \+= usd/);
  assert.match(eng, /dayNow\(\) \{ this\.rollDay\(\); return this\.st\.day; \}/);
  assert.doesNotMatch(eng, /this\.st\.day\.trades \+= 1|this\.st\.day\.realized \+=/);
  assert.match(eng, /async close\([^]*?this\.rollDay\(\); \/\/ 🕛 v226\.10/);
  assert.match(eng, /async fastStop\(\) \{[^]*?this\.rollDay\(\); \/\/ 🕛 v226\.10[^]*?this\.fastBusy = true/);
  for (const f of ['chartsig', 'codebuy', 'codelane', 'engine-fast']) assert.match(read(`app/js/${f}.js`), /\(this\.dayNow\?\.\(\) \|\| this\.st\.day\)\.trades \+= 1/, f);
  assert.match(eng, /const workDay = this\.lastPhaseDate \|\| ph\.kst\.date;/);
  assert.match(eng, /this\.ui\.recap\?\.\(workDay\)/);
  assert.match(eng, /this\.lastPhase = ph\.phase; this\.lastPhaseDate = ph\.kst\.date;/);
  const main = read('app/js/main.js');
  assert.match(main, /recap: d => openRecap\(d \|\| undefined\)/);
  assert.match(main, /engine\.st\.day\.date === date \? engine\.st\.day\.aiKRW : J\.dayCost\(date\)/);
  assert.match(main, /pixel-trading-backup-\$\{kstDay\(b\.at\)\}\.json/);
  assert.match(read('app/js/v196.js'), /toLocaleDateString\('ko-KR', \{ timeZone: 'Asia\/Seoul' \}\)/);
});

test('🕛 지난 날 결산 AI 비용: 그날 직원별 합계', () => {
  mem.clear();
  J.addCost('2026-12-24', 'NOVA', 1000); J.addCost('2026-12-24', 'BULL', 500); J.addCost('2026-12-25', 'NOVA', 70);
  assert.equal(J.dayCost('2026-12-24'), 1500); assert.equal(J.dayCost('2026-12-25'), 70); assert.equal(J.dayCost('2026-12-23'), 0);
});

test('💬 말풍선이 화이트보드 위에 있어도 누르면 시완 차트 · 다른 곳 말풍선은 예전처럼 자세히', () => {
  const o = new OF.Office(el(), el());
  let board = 0, opened = null; o.onBoard = () => { board++; }; o.onOpen = k => { opened = k; }; o.hasNote = () => true;
  o.showBubble('NOVA', '공부 결과: 비트코인 거래량이 늘었어요', 9000);
  const b = o.bubbles.NOVA, click = (x, y) => b.on.click({ clientX: x, clientY: y, stopPropagation() {} });
  const p = o.boardPoint(); // 픽셀: 캔버스 (10,20) + 136·40
  assert.equal(o.boardHit(p.x, p.y), true);
  click(p.x, p.y); assert.equal(board, 1, '칠판이 먼저'); assert.equal(opened, null, '직원 카드 안 열림');
  // 칠판 가장자리 (논리 108·26 / 164·54) 안 · 밖
  assert.equal(o.boardHit(10 + 108, 20 + 26), true); assert.equal(o.boardHit(10 + 164, 20 + 54), true);
  assert.equal(o.boardHit(10 + 107, 20 + 40), false); assert.equal(o.boardHit(10 + 136, 20 + 55), false);
  click(10 + 300, 20 + 300); assert.equal(opened, 'NOVA', '칠판 밖 말풍선은 자세히'); assert.equal(board, 1);
  // 칠판을 안 쓰는 화면(onBoard 없음)은 말풍선 그대로
  opened = null; o.onBoard = null; click(p.x, p.y); assert.equal(opened, 'NOVA');
  // 캔버스 누르기와 같은 칸
  o.onBoard = () => { board++; }; o.tap({ clientX: p.x, clientY: p.y }); assert.equal(board, 2);
  // 🏢 3D: office3d 의 boardHit 를 씀
  o.use3d({ frame() {}, anchor: () => null, boardPoint: () => ({ x: 5, y: 5 }), boardHit: (x, y) => x < 50 && y < 50, destroy() {} });
  click(20, 20); assert.equal(board, 3);
  opened = null; click(200, 200); assert.equal(opened, 'NOVA');
  o.drop3d();
  assert.match(read('app/js/office3d.js'), /boardHit\(cx, cy\) \{ const b = boardRect\(\)/);
});
