// 🎚 v228.x 확신도로 막힌 매수 성적표 (lowconf 유령 · 지금 모드 · 7일 · 채점된 것만 · 문턱 차이 칸 · 가장 깎은 칸 · 구제 실제 · 판정 · 서버→폰)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const L = await import('../../app/js/lowconf.js');
const CG = (await import('../../app/js/confgate.js')).CG;
const SH = await import('../../app/js/srvhost.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, H = 3600e3;
const NOW = Date.parse('2026-12-27T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
// 유령: 관문 값 gv · 문턱 thr (눈금 안 씀) · pct (채점 뒤)
const gh = (gv, thr, pct, o = {}) => ({ at: NOW - 2 * H, market: 'KRW-AAA', price: 100, stopPct: 1, targetPct: 1.5, mode: 'dry', md: 'dry', kind: 'skip', type: 'lowconf', cfv: gv, cfw: [gv, gv, thr], cfc: [gv, gv, thr, 0], pg: 1, ...(pct == null ? {} : { sim: pct + 0.1, pct }), ...o });
const reset = () => { mem.clear(); L.lcReset(); };

test('🎚 재료 키는 확신도 관문 유령 키와 같음', () => { assert.equal(L.LC.key, CG.ghost); });

test('🎚 쓸 유령: lowconf · 지금 모드 · 7일 · 채점된 것만 (미래·안 채점·다른 모드·다른 종류 뺌)', () => {
  const gs = [
    gh(55, 60, -0.3),
    gh(55, 60, null), // 안 채점
    gh(55, 60, 0.4, { md: 'live', mode: 'live' }), // 다른 모드
    gh(55, 60, 0.4, { at: NOW - 8 * DAY }), // 7일 밖
    gh(55, 60, 0.4, { at: NOW + 60e3 }), // 미래 (앞날 값)
    gh(55, 60, 0.4, { type: 'nearmiss' }),
    gh(55, 60, 0.4, { kind: 'entry' }),
    { ...gh(55, 60, 0.2), md: undefined }, // md 없으면 mode
  ];
  const xs = L.lcRows(gs, 'dry', NOW);
  assert.deepEqual(xs.map(g => g.pct), [-0.3, 0.2]);
  assert.equal(L.lcRows(gs, 'live', NOW).length, 1);
});

test('🎚 문턱과 차이: 눈금을 썼으면 맞춘 값 · cfc 없으면 cfw 문턱 · 칸 나눔 −6 / −15', () => {
  assert.equal(L.lcGap({ cfc: [50, 57, 60, 1] }), -3);
  assert.equal(L.lcGap({ cfc: [50, 57, 60, 0] }), -10);
  assert.equal(L.lcGap({ cfv: 44, cfw: [44, 44, 60] }), -16);
  assert.equal(L.lcGap({ cfv: 44 }), null);
  assert.deepEqual([-1, -6, -6.5, -7, -15, -16, -30, null].map(L.lcBand), [0, 0, 1, 1, 1, 2, 2, -1]);
});

test('🎚 요약: 칸별 · 가장 깎은 칸별 (승우 둘은 하나로 · 예전 유령은 모름) · 구제 실제는 일지 cfc[4]=1 지금 모드 7일만', () => {
  reset();
  const gs = [gh(57, 60, 0.5, { cfk: 'win' }), gh(55, 60, 0.3, { cfk: 'ace' }), gh(50, 60, -0.2, { cfk: 'ac2' }), gh(40, 60, -0.6), gh(42, 60, -0.4, { cfk: 'zzz' })];
  const tr = [
    { mode: 'dry', pct: 0.4, cfc: [57, 57, 60, 0, 1], at: new Date(NOW - H).toISOString() },
    { mode: 'dry', pct: -0.2, cfc: [57, 57, 60, 0, 1], at: new Date(NOW - 2 * H).toISOString() },
    { mode: 'live', pct: 3, cfc: [57, 57, 60, 0, 1], at: new Date(NOW - H).toISOString() }, // 다른 모드
    { mode: 'dry', pct: 3, cfc: [57, 57, 60, 0, 1], at: new Date(NOW - 9 * DAY).toISOString() }, // 7일 밖
    { mode: 'dry', pct: 3, cfc: [57, 57, 60, 0, 0], at: new Date(NOW - H).toISOString() }, // 구제 아님
    { mode: 'dry', pct: 3, cfc: [57, 57, 60, 0, 1], at: new Date(NOW - H).toISOString(), gone: 1 },
  ];
  const s = L.lcSum(cfg(), NOW, gs, tr);
  assert.equal(s.a[0], 5);
  assert.deepEqual(s.b.map(x => x[0]), [2, 1, 2]);
  assert.equal(s.b[0][1], 0.4); assert.equal(s.b[0][2], 100);
  assert.deepEqual(s.r.slice(0, 3), [2, 0.1, 50]);
  const k = Object.fromEntries(s.k.map(x => [x[0], x[1]]));
  assert.deepEqual(k, { win: 1, ace: 2, none: 2 });
  assert.equal(L.lcKo('ace'), '승우'); assert.equal(L.lcKo('none'), '모름'); assert.equal(L.lcKo('mtf'), '차트');
});

test('🎚 판정: 20건↑ · |t| ≥ 1.5 일 때만 · 아니면 아직 판단 이름', () => {
  assert.equal(L.lcVerdict([12, -0.5, 30, -3]), '아직 판단 이름 (12건)');
  assert.equal(L.lcVerdict([25, -0.1, 40, -1.2]), '아직 판단 이름 (25건)');
  assert.equal(L.lcVerdict([25, -0.31, 30, -2.4]), '관문이 돈을 지켰어요 (막힌 것 평균 −0.31%)');
  assert.equal(L.lcVerdict([25, 0.42, 60, 2.1]), '관문이 너무 깐깐해요 (막힌 것 평균 +0.42% · t 2.1) → 문턱 낮추기 검토');
  assert.equal(L.lcMark([12, -0.4, 20, -2]), '✅ 잘 막음');
  assert.equal(L.lcMark([12, 0.4, 70, 2]), '⚠ 깐깐');
  assert.equal(L.lcMark([5, 0.4, 70, 2]), '…');
  assert.equal(L.lcT([1]), null);
});

test('🎚 서버 → 폰: stSlice lcb (1.5KB 안) → lcIn · 카드·판정 상자 줄이 서버 값으로 · 폰 혼자면 폰 기록', () => {
  reset();
  const gs = [];
  for (let i = 0; i < 260; i++) gs.push(gh(60 - 1 - (i % 25), 60, (i % 7) / 10 - 0.35, { at: NOW - (i + 1) * 20 * 60e3, market: `KRW-C${i}`, cfk: ['win', 'ace', 'str', 'mtf', 'cons', 'ev', 'dain'][i % 7] }));
  S.save(L.LC.key, gs);
  const sl = SH.stSlice({ st: { positions: [], day: {} }, cfg: cfg(), equity: () => 0 }, { trades: [], now: NOW });
  assert.ok(sl.lcb && Array.isArray(sl.lcb.a));
  assert.ok(JSON.stringify(sl.lcb).length <= 1500);
  const v = L.lcIn(JSON.parse(JSON.stringify(sl.lcb)));
  assert.equal(v.a[0], sl.lcb.a[0]);
  assert.ok(v.a[0] > 20);
  // 서버 보기: 서버 값 없으면 기다림 · 있으면 그 값
  assert.match(L.lcCard(cfg(), NOW, null, true), /서버 값 기다리는 중/);
  const html = L.lcCard(cfg(), NOW, sl.lcb, true);
  assert.match(html, /class="sb lcb"/); assert.match(html, /구제 칸/); assert.match(html, /실제 구제 매수/);
  assert.match(L.lcOne(v), /^🎚 막힌 것 성적: \d+건 평균 [+−]?\d/);
  assert.equal(L.lcOne(L.lcView(cfg(), NOW, null, true)), '');
  // 폰 혼자: 같은 기록이면 같은 값
  L.lcReset();
  assert.deepEqual(L.lcView(cfg(), NOW, null, false).a, v.a);
  // 검사: 이상한 값은 버림
  assert.equal(L.lcIn(null), null); assert.equal(L.lcIn({ a: 1 }), null);
  const bad = L.lcIn({ md: 'x', a: ['3', 'y', 1, 2], k: [['<b>', 1, 2, 3, 4], ['win', 2, 0.1, 50, 1]] });
  assert.equal(bad.md, 'dry'); assert.deepEqual(bad.a, [3, null, 1, 2]); assert.deepEqual(bad.k.map(x => x[0]), ['win']);
});

test('🎚 기록 비면 카드 안 깨짐 · 판정 문구', () => {
  reset();
  const h = L.lcCard(cfg(), NOW);
  assert.match(h, /아직 판단 이름 \(0건\)/); assert.match(h, /아직 채점된 막힌 매수가 없어요/);
});

test('🎚 연결: v196 유령에 cfk · srvhost·viewer·main·owner·index·sw·css·README', () => {
  assert.match(read('app/js/v196.js'), /neg = whyNote\(/);
  assert.match(read('app/js/v196.js'), /\.\.\.\(neg\?\.k \? \{ cfk: neg\.k \} : \{\}\)/);
  assert.match(read('app/js/srvhost.js'), /lcb: \(\(\) => \{ try \{ return lcSlim\(cfg, now, \{ trades \}\)/);
  assert.match(read('app/js/viewer.js'), /st\.lcb = lcIn\(M\.lcb\)/);
  assert.match(read('app/js/main.js'), /lcCard\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.lcb : null, S\.srvView\(\)\)/);
  assert.match(read('app/js/owner.js'), /reason === 'lowconf'/);
  const ix = read('app/index.html');
  assert.ok(ix.includes('id="lccard"'));
  assert.ok(ix.indexOf('id="lccard"') > ix.indexOf('id="hbcard"') && ix.indexOf('id="lccard"') < ix.indexOf('id="mbcard"'));
  assert.ok(read('app/sw.js').includes("'js/lowconf.js'"));
  assert.match(read('app/style.css'), /\.sb\.lcb\{font-size:12px/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 🎚 확신도로 막힌 매수 성적표\n/);
});
