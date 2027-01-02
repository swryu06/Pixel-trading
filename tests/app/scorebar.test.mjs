// 📏 v169 점수 정직하게: ① 계산 보기 · ⑥ 하루 요약 (한 날을 두 번 안 셈 · 닫힌 날만 · 처음엔 가장 오래된 날 건너뜀) ·
//  ② 기준 점수 검사 · ③ 🛑 통과 구간 브레이크 (올리기만 · 2번 연속 · 최대 +1 · 되돌리기는 더 깐깐 · 우연 5% 이하 · −0.3%면 잡음) ·
//  ⭐ 두 번째 끄기 (끄기는 쉬워지기만 · 다시 켜기는 새 날짜 증명) · 기본 기준(needBase)으로 묶음 · 카드 · 📸 줄 · 백업
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
S.DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 점수 회의 길 시험
const J = await import('../../app/js/journal.js');
const N = await import('../../app/js/numbers.js');
const SB = await import('../../app/js/scorebar.js');
const A = await import('../../app/js/agents.js');
const { kitRows } = await import('../../app/js/kit.js');
const { makeBackup } = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

// 한국 날짜 d 의 h시 m분 (ISO)
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const ms = (d, h, m = 0) => Date.parse(at(d, h, m));
const row = (o = {}) => ({ src: 'TEAM', at: o.at, market: o.m ?? 'KRW-A', name: 'x', price: 1000, total: o.total ?? 2.3, need: o.need ?? 2, ...(o.nb != null ? { needBase: o.nb } : {}), sp: 0.8, tp: 1.4, rt: 0.25, xr: o.xr === undefined ? 0 : o.xr, parts: { VIBE: o.vibe ?? 0 }, ...(o.extra || {}) });
const bad = /undefined|NaN|\[object Object\]/;
const reset = () => mem.clear();
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('⑥ 하루 요약 한 날: 칸(기본 기준으로) · 같은 코인 60분 안은 첫 번만 · 절대값 칸 · 회의·같은 기준이었다면 · 영민 · 같은 회의 안 위−아래', () => {
  const d = '2026-12-10';
  const rows = [
    row({ at: at(d, 10), m: 'KRW-A', total: 2.3, xr: 1.0, vibe: -1 }),          // 위험 회피 · 기준 +0.3 → p0 · 합계 2.3 → a200
    row({ at: at(d, 10, 30), m: 'KRW-A', total: 3.9, xr: -1, vibe: -1 }),       // 같은 코인 30분 뒤 → 묶음에서 빠짐 (회의 수엔 들어감)
    row({ at: at(d, 10), m: 'KRW-B', total: 1.8, xr: -0.5, vibe: -1 }),         // −0.2 → n · a175
    row({ at: at(d, 10), m: 'KRW-C', total: 0.5, xr: 0.5, vibe: -1 }),          // −1.5 → f · 절대값 칸 없음
    row({ at: at(d, 11), m: 'KRW-D', total: 4.1, xr: 9, vibe: 1 }),             // +2.1 → s1 · xr 9 → 2.5 로 자름
    row({ at: at(d, 11), m: 'KRW-P', total: 1.0, xr: null }),                   // 채점 전 → 칸엔 없음
    row({ at: at(d, 12), m: 'KRW-F', total: 2.2, need: 2.5, nb: 2, xr: -0.3 }), // 🛑 브레이크로 막힌 줄: 칸은 기본 기준(2)으로 p0 · 회의 통과는 실제 기준(2.5)으로 ✗
    row({ at: at(d, 13), m: 'KRW-E', total: 1.2, need: 1, xr: 0.4 }),           // 위험 선호
    row({ at: at(d, 14), m: 'KRW-X', total: 3, need: 1.7, xr: 1 }),             // 기준이 이상한 줄은 안 셈
  ];
  const r = SB.summarizeDay(rows);
  assert.deepEqual(Object.keys(r).sort(), ['risk_off', 'risk_on']);
  const c = r.risk_off.c;
  assert.deepEqual(c.p0, [2, 0.7, 1.09]);
  assert.deepEqual(c.n, [1, -0.5, 0.25]);
  assert.deepEqual(c.f, [1, 0.5, 0.25]);
  assert.deepEqual(c.s1, [1, 2.5, 6.25]);
  assert.deepEqual(c.a200, [3, 3.2, 7.34]); // A 1.0 · D 2.5 · F −0.3
  assert.deepEqual(c.a175, [1, -0.5, 0.25]);
  assert.equal(c.p1, undefined, '빈 칸은 안 남김');
  assert.deepEqual(r.risk_off.m, [4, 3, 4, 4, 4]); // 회의 10:00 · 10:30 · 11:00 · 12:00(실제 기준 2.5 못 넘음)
  assert.deepEqual(r.risk_off.v, [7, -3]); // 영민 점수는 채점과 상관없이 모든 줄 (A·A·B·C −1 · D +1 · P·F 0)
  assert.deepEqual(r.risk_off.w, [1, 1, 1]); // 10:00 회의: 위(A 1.0) − 아래(B −0.5 · C 0.5 평균 0) = 1
  assert.deepEqual(r.risk_on.c, { p0: [1, 0.4, 0.16], a100: [1, 0.4, 0.16] });
  assert.deepEqual(r.risk_on.m, [1, 1, 0, 0, 0]);
  assert.deepEqual(SB.summarizeDay(rows), r, '같은 입력 → 같은 요약');
  assert.deepEqual(SB.summarizeDay([]), {});
});

test('⑥ 하루 요약 채우기: 처음엔 가장 오래된 날 건너뜀 · 닫힌 날만 · 채점 전 줄은 날 끝 +16시간까지 기다림 · 두 번 안 셈 · 180일', () => {
  const D = ['2026-12-05', '2026-12-06', '2026-12-07'], today = '2026-12-08';
  const rows = [...D, today].flatMap((d, i) => [row({ at: at(d, 10), m: 'KRW-A', total: 2.5, xr: 0.1 * (i + 1) }), row({ at: at(d, 15), m: 'KRW-B', total: 1.9, xr: -0.2 })]);
  const now = ms(today, 10);
  const a = SB.rollDaily(rows, [], null, now);
  assert.deepEqual(a.added, ['2026-12-06', '2026-12-07']); // 12-05 는 앞부분이 잘렸을 수 있어 건너뜀 · 오늘은 안 닫힘
  assert.equal(a.last, '2026-12-07');
  const b = SB.rollDaily(rows, a.days, a.last, now + 3600e3);
  assert.deepEqual(b.added, []); assert.deepEqual(b.days, a.days, '같은 날을 두 번 안 셈');
  // 이미 요약된 날 뒤로 저장값을 잃어도(last 없음) 저장된 요약 뒤부터
  const c = SB.rollDaily(rows, a.days, null, now);
  assert.deepEqual(c.added, []); assert.equal(c.days.length, 2);
  // 채점 전 줄(xr null)이 남은 날: 날 끝 +16시간까지 멈춤 (그 앞날까지만) · 그 뒤엔 채점된 줄만으로 요약
  const pend = [...rows, row({ at: at('2026-12-07', 23, 30), m: 'KRW-Z', total: 2.4, xr: null })];
  const p1 = SB.rollDaily(pend, [], null, ms(today, 10));
  assert.deepEqual(p1.added, ['2026-12-06']); assert.equal(p1.last, '2026-12-06'); assert.equal(p1.stop, '2026-12-07');
  const p2 = SB.rollDaily(pend, p1.days, p1.last, ms(today, 16, 1));
  assert.deepEqual(p2.added, ['2026-12-07']); assert.equal(p2.last, '2026-12-07');
  assert.deepEqual(p2.days.find(x => x.d === '2026-12-07').r.risk_off.c, a.days.find(x => x.d === '2026-12-07').r.risk_off.c, '채점 안 된 줄은 칸에서 빠짐 (회의 수엔 들어감)');
  // 기록이 오늘뿐이면 어제까지 닫힌 것으로 (오늘은 내일 요약)
  const t = SB.rollDaily([row({ at: at(today, 9), xr: 0.2 })], [], null, now);
  assert.equal(t.last, '2026-12-07'); assert.deepEqual(t.added, []);
  const t2 = SB.rollDaily([row({ at: at(today, 9), xr: 0.2 })], t.days, t.last, ms('2026-12-09', 1));
  assert.deepEqual(t2.added, [today]);
  // 기록 없는 날이 끼어도 마지막 날은 어제까지 · 180일까지만
  const long = Array.from({ length: 200 }, (_, i) => row({ at: at(SB.dayAdd('2026-01-01', i), 12), m: `KRW-L${i}`, total: 2.2, xr: 0.1 }));
  const L = SB.rollDaily(long, [], null, ms(SB.dayAdd('2026-01-01', 205), 9));
  assert.equal(L.days.length, SB.BAR.keep); assert.equal(L.days.at(-1).d, SB.dayAdd('2026-01-01', 199)); assert.equal(L.last, SB.dayAdd('2026-01-01', 204));
  assert.ok(L.days.every((x, i) => !i || L.days[i - 1].d < x.d));
  // 화면: 요약된 날 + 요약 전 날(오늘)만 기록에서 · 겹침 없음
  const all = SB.dailyAll(rows, a.days, a.last);
  assert.deepEqual(all.map(x => [x.d, !!x.roll]), [['2026-12-06', false], ['2026-12-07', false], [today, true]]);
});

test('묶음 통계: 날짜별 평균의 평균 · 날짜 t · 묶음 평균 · 같은 날 짝 차이 · from 뒤 날짜만', () => {
  const rec = (d, c) => ({ d, r: { risk_off: { c } } });
  const recs = [rec('2026-12-01', { p0: [2, 0.4, 0.1], n: [1, -0.2, 0.04] }), rec('2026-12-02', { p0: [1, -0.6, 0.36], n: [1, 0.1, 0.01] }), rec('2026-12-03', { p1: [1, 0.3, 0.09] })];
  const p = SB.poolOf(recs, 'risk_off', ['p0', 'p1', 'p2']);
  assert.equal(p.n, 4); assert.equal(p.B, 3); close(p.mean, -0.033, 1e-3); close(p.cm, 0.025, 1e-3);
  const ds = [0.2, -0.6, 0.3], m = ds.reduce((s, x) => s + x, 0) / 3, sd = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / 2);
  close(p.t, +(m / (sd / Math.sqrt(3))).toFixed(2), 1e-9);
  const near = SB.poolOf(recs, 'risk_off', ['n']), v = SB.pairOf(p, near);
  assert.equal(v.B, 2); close(v.mean, ((0.2 - -0.2) + (-0.6 - 0.1)) / 2, 1e-3);
  assert.equal(SB.poolOf(recs, 'risk_off', ['p0'], '2026-12-01').n, 1, 'from 뒤 날짜만');
  assert.equal(SB.poolOf(recs, 'risk_on', ['p0']).n, 0);
  assert.equal(SB.poolOf(recs, null, ['p0']).n, 3, '분위기 전부');
  assert.deepEqual(SB.cellsIn(0, 1.5), ['p0', 'p1', 'p2']); assert.deepEqual(SB.cellsIn(0.5, 2), ['p1', 'p2', 's0']); assert.deepEqual(SB.cellsIn(1, 2.5), ['p2', 's0', 's1']);
  assert.deepEqual(SB.cellsIn(-0.5, 0), ['n']); assert.deepEqual(SB.cellsIn(1.5, Infinity), ['s0', 's1', 's2']);
});

// 날짜마다 같은 모양의 요약: 통과 칸(c) 값 pass · 바로 아래(n) 값 near · 날짜마다 ±j 흔들림
const recsOf = (from, k, { pass = -0.4, near = 0, cell = 'p0', nP = 3, j = 0.05, g = 'risk_off', more = {} } = {}) => Array.from({ length: k }, (_, i) => {
  const d = SB.dayAdd(from, i), v = pass + (i % 2 ? j : -j), c = { [cell]: [nP, +(nP * v).toFixed(4), +(nP * v * v).toFixed(4)], n: [2, +(2 * near).toFixed(4), +(2 * near * near).toFixed(4)] };
  for (const [id, x] of Object.entries(more)) { const y = x + (i % 2 ? -j : j); c[id] = [nP, +(nP * y).toFixed(4), +(nP * y * y).toFixed(4)]; }
  return { d, r: { [g]: { c } } };
});

test('🛑 브레이크: 8일·20묶음 전엔 안 봄 · 손해 확인 2번 연속(새 날짜가 있을 때만 셈)이면 +0.5 · 그 뒤 날짜만 · 최대 +1 · 바로 아래보다 나으면 안 올림', () => {
  const now = ms('2026-12-20', 9);
  let st = null, o;
  o = SB.brakeStep(st, recsOf('2026-12-01', 7), 'risk_off', now); st = o.st;
  assert.equal(st.up, 0, '7일: 날짜 8일 전');
  o = SB.brakeStep(st, recsOf('2026-12-01', 8), 'risk_off', now); st = o.st;
  assert.equal(st.up, 1); assert.equal(o.change, null); assert.equal(st.chk.bad, true);
  assert.ok(st.chk.t <= -st.chk.crit, JSON.stringify(st.chk));
  o = SB.brakeStep(st, recsOf('2026-12-01', 8), 'risk_off', now); st = o.st;
  assert.equal(st.up, 1, '새 날짜가 없으면 확인으로 안 셈 (같은 자료로 2번 연속 안 됨)'); assert.equal(o.change, null);
  const r9 = recsOf('2026-12-01', 9);
  o = SB.brakeStep(st, r9, 'risk_off', now); st = o.st;
  assert.deepEqual([o.change?.kind, o.change?.from, o.change?.to, st.b, st.from, st.up], ['up', 0, 0.5, 0.5, '2026-12-09', 0]);
  assert.match(SB.changeText(o.change), /^🛑 위험 회피 기준 2 → 2\.5 \(통과 후보가 9일간 −0\.\d+% · 묶음 27개 · t −\d+(\.\d+)? ≤ −\d\.\d+ · 2번 연속\)$/);
  // 올린 뒤엔 그 뒤 날짜만: 새 통과 구간 [0.5, 2) = p1·p2·s0 · 바로 아래 p0
  let more = r9.concat(recsOf('2026-12-10', 7, { cell: 'p1' }));
  o = SB.brakeStep(st, more, 'risk_off', now); st = o.st; assert.equal(st.up, 0, '바꾼 뒤 7일');
  more = r9.concat(recsOf('2026-12-10', 9, { cell: 'p1' }));
  o = SB.brakeStep(st, more.slice(0, -1), 'risk_off', now); st = o.st; assert.equal(st.up, 1);
  o = SB.brakeStep(st, more, 'risk_off', now); st = o.st;
  assert.equal(o.change?.to, 1); assert.equal(st.b, 1);
  // 최대 +1: 더 나빠도 그대로
  const capR = more.concat(recsOf('2026-12-19', 10, { cell: 'p2' }));
  for (let k = 8; k <= 10; k++) { o = SB.brakeStep(st, capR.slice(0, more.length + k), 'risk_off', now); st = o.st; assert.equal(o.change, null); }
  assert.equal(st.b, SB.BAR.cap);
  // 바로 아래(기준 −0.5~기준)가 더 나쁘면(점수가 순서는 맞힘) 안 올림
  let s2 = null;
  for (let k = 8; k <= 10; k++) { o = SB.brakeStep(s2, recsOf('2026-12-01', k, { near: -1.2 }), 'risk_off', now); s2 = o.st; assert.equal(o.change, null); }
  assert.equal(s2.chk.bad, false); assert.ok(s2.chk.vs > 0);
  // 다른 분위기 자료는 안 셈
  let s3 = null;
  for (let k = 8; k <= 10; k++) { o = SB.brakeStep(s3, recsOf('2026-12-01', k, { g: 'neutral' }), 'risk_off', now); s3 = o.st; }
  assert.equal(s3.b, 0); assert.equal(s3.chk, null);
});

test('🛑 브레이크 되돌리기: 올린 기준의 통과 구간 + 한 단계 낮춘 기준도 + · 새 날짜 8일↑ · 2번 연속일 때만 −0.5 (기본 기준 아래로는 안 감)', () => {
  const now = ms('2026-12-30', 9);
  const st0 = { b: 0.5, from: '2026-12-09', up: 0, dn: 0, seen: '2026-12-09' };
  // 올린 통과 구간 [0.5, 2) = p1 +0.2 · 낮춘 기준 통과 구간 [0, 1.5) 에 p0 −0.6 (섞으면 −) → 안 내림
  const mixed = recsOf('2026-12-10', 10, { cell: 'p1', pass: 0.2, more: { p0: -0.6 } });
  let st = st0, o;
  for (let k = 8; k <= 10; k++) { o = SB.brakeStep(st, mixed.slice(0, k), 'risk_off', now); st = o.st; assert.equal(o.change, null); }
  assert.equal(st.chk.lo, false); assert.equal(st.b, 0.5);
  // 둘 다 + → 8일째 1번 · 9일째 2번 연속 → 내림
  const good = recsOf('2026-12-10', 9, { cell: 'p1', pass: 0.2, more: { p0: 0.1 } });
  st = st0;
  o = SB.brakeStep(st, good.slice(0, 7), 'risk_off', now); st = o.st; assert.equal(st.dn, 0);
  o = SB.brakeStep(st, good.slice(0, 8), 'risk_off', now); st = o.st; assert.equal(st.dn, 1); assert.equal(o.change, null);
  o = SB.brakeStep(st, good, 'risk_off', now); st = o.st;
  assert.deepEqual([o.change?.kind, o.change?.to, st.b], ['down', 0, 0]);
  assert.match(SB.changeText(o.change), /위험 회피 기준 2\.5 → 2 \(올린 기준의 통과 후보가 9일간 \+0\.\d+% · 한 단계 낮춰도 \+0\.\d+% · 2번 연속 → 되돌림\)$/);
  // 기본 기준(b 0)에선 좋아도 더 안 내림
  o = SB.brakeStep({ b: 0 }, good, 'risk_off', now); assert.equal(o.change, null); assert.equal(o.st.b, 0); assert.equal(o.st.chk.lo, undefined);
});

// 모의 세계 (실제 요약·브레이크 코드): 날마다 시장 흐름 ~N(0, 0.25) · 묶음 흩어짐 0.8 · 통과 1~6 · 바로 아래 1~4 · 먼 아래 2~5 · ⭐ 0~2 묶음
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
function world(seed, { edgePass = 0, days = 180, mkt = 0.25, sdC = 0.8 } = {}) {
  const r = rng(seed), recs = [];
  let st = null, first = null;
  for (let i = 0; i < days; i++) {
    const d = SB.dayAdd('2026-01-01', i), m = gauss(r) * mkt, rows = [];
    let k = 0;
    const add = (lo, hi, edge) => { const rel = lo + r() * (hi - lo); rows.push({ src: 'TEAM', at: at(d, 9 + Math.floor(k / 3) / 4), market: `KRW-C${k++}`, total: +(2 + rel).toFixed(2), need: 2, needBase: 2, xr: +(m + edge + gauss(r) * sdC).toFixed(3), parts: { VIBE: 0 } }); };
    for (let j = 1 + Math.floor(r() * 6); j > 0; j--) add(0, 1.5, edgePass);
    for (let j = 1 + Math.floor(r() * 4); j > 0; j--) add(-0.5, 0, 0);
    for (let j = 2 + Math.floor(r() * 4); j > 0; j--) add(-2, -0.5, 0);
    for (let j = Math.floor(r() * 3); j > 0; j--) add(1.5, 3, 0);
    recs.push({ d, r: SB.summarizeDay(rows) });
    const o = SB.brakeStep(st, recs, 'risk_off', ms(SB.dayAdd(d, 1), 10));
    st = o.st;
    if (o.change?.kind === 'up' && first == null) first = i + 1;
  }
  return first;
}

test('🛑 플라세보: 통과 구간에 아무 차이 없는 세계 200번 × 180일 → 우연히 기준을 올린 비율 ≤ 5%', () => {
  let hit = 0;
  for (let s = 1; s <= 200; s++) if (world(s * 7919 + 180) != null) hit++;
  const p = hit / 200;
  console.log(`# 플라세보: 180일 안에 우연히 올린 비율 ${(p * 100).toFixed(1)}% (${hit}/200)`);
  assert.ok(p <= 0.05, `${p}`);
  // t ≤ −2 그대로 (날짜 수 기준 없이)였다면 훨씬 자주 올림 → 기준이 필요한 이유
  assert.ok(SB.barCrit(8) > 3 && SB.barCrit(30) > 2.6 && SB.barCrit(180) >= 2.5 && SB.barCrit(2) >= 2);
});

test('🛑 검정력: 통과 구간이 −0.3%(비용 뺌)인 세계 120번 → 60일 안에 80% 넘게 올림 · 가운데 값 35일 이하', () => {
  const fs = [];
  for (let s = 1; s <= 120; s++) { const f = world(s * 104729 + 7, { edgePass: -0.3, days: 60 }); if (f != null) fs.push(f); }
  fs.sort((a, b) => a - b);
  const p60 = fs.length / 120, med = fs[Math.floor(fs.length / 2)];
  console.log(`# 검정력: −0.3% 세계 60일 안에 올린 비율 ${(p60 * 100).toFixed(1)}% · 가운데 ${med}일 · 30일 안 ${(fs.filter(x => x <= 30).length / 120 * 100).toFixed(0)}%`);
  assert.ok(p60 >= 0.8, `${p60}`); assert.ok(med <= 35, `${med}`);
});

test('⭐ 두 번째 끄기: 예전 규칙이 끄면 잠금 · ⭐ 묶음 날짜 평균 ≤ 0 (8일·20묶음)이면 끔 · 다시 켜기는 꺼진 뒤 새 날짜로 평균 > 0 + 예전 규칙 켜짐', () => {
  const now = ms('2026-12-30', 9);
  const star = (from, k, v) => recsOf(from, k, { cell: 's0', pass: v });
  let o = SB.starStep(null, star('2026-12-01', 10, 0.3), false, now);
  assert.deepEqual([o.change?.kind, o.change?.why, o.s.off], ['off', 'old', true]);
  o = SB.starStep(null, star('2026-12-01', 7, -0.3), true, now); assert.equal(o.change, null, '7일 → 아직');
  o = SB.starStep(null, star('2026-12-01', 8, -0.3), true, now);
  assert.deepEqual([o.change?.kind, o.change?.why, o.s.from], ['off', 'xr', '2026-12-08']);
  assert.match(SB.starText(o.change), /⭐ 가산점 꺼짐 \(두 번째 검사\).*8일간 −0\.3%/);
  o = SB.starStep(null, star('2026-12-01', 8, 0.3), true, now); assert.equal(o.change, null, '+ 면 그대로 켜짐'); assert.equal(o.s.off, false);
  // 꺼진 뒤: 새 날짜 8일 + 예전 규칙 켜짐 → 다시 켬 · 예전 규칙이 꺼져 있으면 그대로
  const off = { off: true, from: '2026-12-08', why: 'xr' }, after = star('2026-12-01', 8, -0.3).concat(star('2026-12-09', 8, 0.25));
  assert.equal(SB.starStep(off, after.slice(0, 15), true, now).change, null, '꺼진 뒤 7일');
  assert.equal(SB.starStep(off, after, false, now).change, null, '예전 규칙이 꺼져 있음');
  o = SB.starStep(off, after, true, now); assert.equal(o.change?.kind, 'on'); assert.equal(o.s.off, false);
  assert.equal(SB.starStep(off, star('2026-12-01', 8, -0.3).concat(star('2026-12-09', 8, -0.01)), true, now).change, null);
  // 문: ⚙ 가산점 끔 → 꺼짐 · 자동 → 예전 && 잠금 아님 · 그림자·끔 → 예전 그대로
  const L = { star: { off: true } }, U = { star: { off: false } };
  assert.equal(SB.starGate({ strongBonus: false }, true, U), false);
  assert.equal(SB.starGate({}, true, U), true); assert.equal(SB.starGate({}, false, U), false); assert.equal(SB.starGate({}, true, L), false);
  assert.equal(SB.starGate({ passBrake: 'shadow' }, true, L), true); assert.equal(SB.starGate({ passBrake: 'off' }, true, L), true);
  assert.equal(SB.starGate({ passBrake: 'shadow' }, false, U), false);
});

// 엔진 (가짜 화면)
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', strongBonus: true });
  return { e, said, logs };
}
const P = (total, ret, xr) => ({ src: 'TEAM', verdict: 'BUY', total, need: 2, ret, ...(xr != null ? { xr } : {}), market: 'KRW-Z', at: '', horizonH: 1 });
const BAD = [...Array(30)].map(() => P(4, -0.54, -0.3)).concat([...Array(20)].map(() => P(2.5, -0.12, -0.1)));
const GOOD = [...Array(30)].map(() => P(4, 0.5, 0.3)).concat([...Array(20)].map(() => P(2.5, 0.1, 0.05)));

test('⭐ 엔진: 예전 규칙이 끄면 잠금 → 기록이 좋아져도(새 날짜 증명 전) 자동은 꺼짐 · ⚙ 그림자·끔은 예전 그대로 · 끄기는 예전보다 늦지 않음', async () => {
  reset();
  try {
    S.save('preds', GOOD);
    let { e } = await engine();
    assert.equal(e.starOn(), true); assert.equal(SB.barState().star, undefined, '켜져 있으면 안 씀');
    S.save('preds', BAD);
    assert.equal(e.starOn(), false); assert.equal(SB.barState().star.off, true); assert.equal(SB.barState().star.why, 'old');
    assert.equal(SB.starLatch(e.cfg), false, '이미 잠김 → 안 씀');
    S.save('preds', GOOD);
    assert.equal(J.strongOn(e.cfg), true, '예전 규칙은 다시 켜짐');
    assert.equal(e.starOn(), false, '자동: 새 날짜 증명 전엔 꺼짐');
    assert.equal(e.meetCtx({ scalpRef: true, picks: [], market: {} }, e.ph()).strongOn, false);
    e.cfg.passBrake = 'shadow'; assert.equal(e.starOn(), true);
    e.cfg.passBrake = 'off'; assert.equal(e.starOn(), true);
    e.cfg.passBrake = 'auto'; e.cfg.strongBonus = false; assert.equal(e.starOn(), false);
    // 끔(⚙ passBrake off)이면 잠금도 안 씀
    S.save('scoreBar', {}); S.save('preds', BAD); e.cfg.strongBonus = true; e.cfg.passBrake = 'off';
    assert.equal(e.starOn(), false); assert.equal(SB.barState().star, undefined);
  } finally { reset(); }
});

// 저장소에 날짜별 점수판 줄: 통과 구간(기본 기준 2 위) 묶음이 손해
function seedDays(from, k, { pass = -0.8, g = 2 } = {}) {
  const out = [];
  for (let i = 0; i < k; i++) {
    const d = SB.dayAdd(from, i);
    for (let j = 0; j < 4; j++) out.push(row({ at: at(d, 10 + j), m: `KRW-P${i}-${j}`, total: g + 0.2 + j * 0.3, need: g, nb: g, xr: +(pass + (j % 2 ? 0.1 : -0.1) + (i % 3) * 0.05).toFixed(3), vibe: -1 }));
    out.push(row({ at: at(d, 15), m: `KRW-N${i}`, total: g - 0.3, need: g, nb: g, xr: 0.1, vibe: -1 }));
    out.push(row({ at: at(d, 16), m: `KRW-L${i}`, total: 1.3, need: 1, nb: 1, xr: 0.2, vibe: 0.5 }));
  }
  return out;
}

test('🛑 하루 틱(저장소): 요약 채우고 하루 한 번만 확인 · 2번 연속이면 위험 회피 기준 +0.5 · 기록·알림 글 · brakeOf 자동/그림자/끔', async () => {
  reset();
  try {
    const cfg = { ...S.DEFAULT_SETTINGS, barLow: 'off' };
    const rows = seedDays('2026-11-01', 11);
    S.save('preds', rows);
    const r1 = SB.barTick(cfg, ms('2026-11-11', 9), { oldOn: () => true });
    assert.equal(r1.wait, false); assert.equal(r1.added.length, 9); // 11-01 건너뜀 · 11-02~11-10 · 11-11 은 오늘
    assert.equal(SB.dailyLoad().length, 9); assert.equal(SB.barState().last, '2026-11-10');
    assert.equal(SB.barState().br.risk_off.up, 1); assert.deepEqual(r1.changes, []);
    assert.equal(SB.barTick(cfg, ms('2026-11-11', 20)), null, '같은 날 두 번째 → 바로 끝');
    const r2 = SB.barTick(cfg, ms('2026-11-12', 9), { oldOn: () => true });
    assert.deepEqual(r2.added, ['2026-11-11']); assert.equal(r2.changes.length, 1);
    const c = r2.changes[0];
    assert.deepEqual([c.g, c.kind, c.from, c.to, c.mode], ['risk_off', 'up', 0, 0.5, 'auto']);
    assert.match(SB.changeText(c), /^🛑 위험 회피 기준 2 → 2\.5 \(통과 후보가 10일간 −0\.\d+% · 묶음 40개/);
    const st = SB.barState();
    assert.equal(st.hist[0].kind, 'up'); assert.equal(st.hist[0].day, '2026-11-12'); assert.equal(st.br.risk_on.b, 0);
    assert.deepEqual(SB.brakeOf(cfg).risk_off.add, 0.5); assert.match(SB.brakeOf(cfg).risk_off.why, /통과 후보가 10일간 −0\.\d+%/);
    assert.equal(SB.brakeOf({ passBrake: 'shadow' }).risk_off.add, 0); assert.equal(SB.brakeOf({ passBrake: 'shadow' }).risk_off.sh, 0.5);
    assert.deepEqual(SB.brakeOf({ passBrake: 'off' }), {});
    assert.equal(SB.brakeOf(cfg).risk_on, undefined);
    // 📸 줄 · 카드
    const kit = Object.fromEntries(kitRows(cfg, { today: '2026-11-12' }).map(x => [x[3], x]));
    assert.match(kit.passbrake[1], /위험 회피 \+0\.5/); assert.match(kit.passbrake[2], /2026-11-12 확인 · 위험 회피 통과 구간 10일 −/);
    assert.ok(kit.barcheck && !bad.test(kit.barcheck.join(' ')), String(kit.barcheck));
    const card = SB.barCard(S.load('preds', []), cfg, ms('2026-11-12', 9));
    for (const k of ['하루 요약 10/180일', '위험 회피 때 기준을 2점으로 올린 게 돈이 됐나', '영민 점수 두 번 깎임', '위험 회피 기준 2 → <b>2.5</b> (🛑 +0.5)', '바뀐 기록', '⭐ 두 번째 끄기 검사', '같은 기준이었다면 1.25점']) assert.ok(card.includes(k), k);
    assert.ok(!bad.test(card));
    // ⚙ 끔: 요약은 채우지만 브레이크·⭐ 확인 안 함
    S.save('scoreBar', { ...SB.barState(), chk: null });
    const before = JSON.stringify(SB.barState().br);
    assert.equal(SB.barTick({ ...cfg, passBrake: 'off' }, ms('2026-11-12', 10)).changes.length, 0);
    assert.equal(JSON.stringify(SB.barState().br), before);
    assert.match(SB.brakeKit({ passBrake: 'off' })[0], /⚙ 끔/);
  } finally { reset(); }
});

test('🛑 엔진 틱: 10분마다 · 자동이면 영민이 말함 · 그림자면 기록만 · 회의에 넘기는 기준(bar) · 실패해도 매매와 무관', async () => {
  reset();
  try {
    S.save('preds', seedDays('2026-11-01', 12));
    S.save('scoreBar', { v: 1, last: '2026-11-01', br: { risk_off: { b: 0, up: 1, seen: '2026-11-09' } } });
    S.save('scoreDaily', []);
    let { e, said } = await engine();
    e.barTick(ms('2026-11-12', 9));
    assert.ok(said.some(([a, t]) => a === 'VIBE' && /🛑 위험 회피 기준 2 → 2\.5/.test(t)), JSON.stringify(said));
    assert.deepEqual(e.meetCtx({ scalpRef: true, picks: [], market: {} }, e.ph()).bar.risk_off.add, 0.5);
    assert.equal(e.barTick(ms('2026-11-12', 9) + 60e3), null, '10분 안 → 안 봄');
    // 그림자: 같은 상황에서 말하지 않고 기록만 · 회의 기준 그대로
    S.save('scoreBar', { v: 1, last: '2026-11-01', br: { risk_off: { b: 0, up: 1, seen: '2026-11-09' } } }); S.save('scoreDaily', []);
    let logs; ({ e, said, logs } = await engine()); e.cfg.passBrake = 'shadow';
    e.barTick(ms('2026-11-12', 9));
    assert.ok(!said.some(([, t]) => /🛑/.test(t)));
    assert.ok(logs.some(([, t]) => /🛑 위험 회피 기준 2 → 2\.5 .*\(그림자: 실제 기준은 그대로\)/.test(t)), JSON.stringify(logs));
    assert.equal(e.meetCtx({ scalpRef: true, picks: [], market: {} }, e.ph()).bar.risk_off.add, 0);
    // 저장값이 깨져도 엔진은 그대로
    mem.set('pt.scoreBar', '{broken'); mem.set('pt.scoreDaily', '"x"');
    ({ e } = await engine());
    assert.doesNotThrow(() => e.barTick(ms('2026-11-13', 9))); assert.deepEqual(e.barOf(), {});
  } finally { reset(); }
});

test('🛡 점수판 기록(preds)이 깨진 동안 하루 틱은 날짜를 안 닫음 · 고친 뒤 빠진 날짜를 채움', () => {
  reset();
  try {
    const cfg = { ...S.DEFAULT_SETTINGS, barLow: 'off' };
    S.save('preds', seedDays('2026-11-01', 11));
    S.save('scoreBar', { v: 1, last: '2026-11-01' }); S.save('scoreDaily', []);
    S.storeIssue.bad.preds = { at: 1, why: '모양이 틀림', kept: false };
    assert.equal(SB.barTick(cfg, ms('2026-11-12', 9), { oldOn: () => true }), null);
    assert.equal(SB.barState().last, '2026-11-01', 'last 안 움직임'); assert.deepEqual(SB.dailyLoad(), []);
    delete S.storeIssue.bad.preds;
    const r = SB.barTick(cfg, ms('2026-11-12', 9), { oldOn: () => true });
    assert.equal(r.added.length, 10); assert.equal(SB.barState().last, '2026-11-11'); // 11-02~11-11 모두 채움
  } finally { delete S.storeIssue.bad.preds; reset(); }
});

// 회의 (가짜 AI): 위험 회피 · 직원 점수로 합계를 정함
const mk = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, sf: { m5: { atrPct: 0.4 } }, q: 0.4, sim: null, book: null });
function fakeLLM(score, regime = 'risk_off') {
  const calls = [];
  return { calls, async ask({ who }) {
    calls.push(who);
    const items = ['KRW-AAA', 'KRW-BBB'].map((m, i) => ({ market: m, score: i ? 0 : score, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime, summary: '조심', evidence: [], items: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : who === 'TARO' ? items : [] };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else if (who === 'ZEN') j = { verdict: 'HOLD', conviction: 50, thesis: 't', key_evidence: [], invalidation: 'i', summary: '관망', risk_codes: ['sell_pressure'] };
    else throw new Error('불리면 안 됨 ' + who);
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const mctx = (o = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, relayUrl: '', style: 'swing', debateNumeric: false, maxReview: 1 }, snap: { picks: [mk('KRW-AAA', '에이', 1000), mk('KRW-BBB', '비비', 2000)], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: { TARO: { n: 20, w: 1.2 } }, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...o,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('📏 회의: 실제 기준 = 기본 + 🛑 브레이크 (ctx.bar) · need·needBase 둘 다 · 브레이크로 막힌 후보 표시 · 영민·도현 말 · 계산 보기(calc)', async () => {
  // 민재 +2 × 1.2 = 2.4 · 품질 0.4 × 0.5 = 0.2 → 합계 2.6 (위험 회피 기본 2 · 브레이크 +1 → 3)
  let llm = fakeLLM(2), o = io();
  let r = await A.runResearch(llm, mctx({ bar: { risk_off: { add: 1, sh: 1, why: '통과 후보가 9일간 −0.4%' } } }), o);
  assert.equal(r.board[0].total, 2.6); assert.equal(r.need, 3); assert.equal(r.needBase, 2); assert.deepEqual(r.bar, { add: 1, why: '통과 후보가 9일간 −0.4%' });
  assert.equal(r.reason, 'weak'); assert.ok(!llm.calls.includes('ZEN'), '토론 안 함');
  assert.equal(r.notes['KRW-AAA'], '기준(3점 · 기본 2 + 🛑 1) 미달 · 토론 안 함 (🛑 브레이크로 막힘)');
  assert.ok(o.said.some(([a, t]) => a === 'VIBE' && t === '🛑 위험 회피 기준 2 → 3 (통과 후보가 9일간 −0.4%)'));
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /기준\(3점 · 기본 2 \+ 🛑 1\)에 못 미칩니다/.test(t)));
  assert.deepEqual(r.calc['KRW-AAA'].s, [['TARO', 2, 1.2, 2, 2.4]]); assert.deepEqual(r.calc['KRW-AAA'].q, [0.4, 0.5]);
  assert.ok(r.calc['KRW-AAA'].nd.includes('NOVA') && r.calc['KRW-AAA'].nd.includes('VIBE'));
  assert.equal(r.calc['KRW-AAA'].kn, undefined, '시완 장면 없으면 안 남김');
  // 계산 보기 글 (lastResult 모양)
  const lr = { board: r.board, regime: r.regime, need: r.need, needBase: r.needBase, calc: r.calc, vr: { r: 1, ago: 12 } };
  const L = SB.calcLines(lr, 'KRW-AAA');
  assert.ok(L.every(t => !bad.test(t) && !/null/.test(t)), L.join('\n'));
  assert.equal(L[0], '직원 점수: 자료 있는 직원 1명 (자료 없는 재윤·기찬·헌재·영민 빼고)');
  assert.ok(L.includes('· 민재 +2 × 성적 가중치 1.2 = +2.4점'), L.join('\n'));
  assert.ok(!L.some(t => /^· 0점: /.test(t)), L.join('\n'));
  assert.ok(L.includes('차트 품질 점수 q 0.4 × 0.5 = +0.2점'));
  assert.ok(L.includes('합계 +2.6점'));
  assert.ok(L.includes('기준 3점 (기본 2 + 🛑 브레이크 1) → 기준까지 −0.4'), L.join('\n'));
  assert.ok(L.includes('시장 분위기: 위험 회피 (영민 · ♻ 12분 전 판단 재사용)'));
  assert.equal(SB.boardHead(lr), '시장 분위기 위험 회피 · 기준 3점 (🛑 +1) · ♻ 12분 전 판단');
  // 브레이크 없음: 예전 그대로 (기준 2 · 토론)
  llm = fakeLLM(2); o = io();
  r = await A.runResearch(llm, mctx(), o);
  assert.equal(r.need, 2); assert.equal(r.needBase, 2); assert.equal(r.bar, undefined); assert.ok(llm.calls.includes('ZEN'));
  assert.ok(!o.said.some(([, t]) => /🛑/.test(t)));
  assert.equal(A.needOf(r), 2); assert.equal(A.needOf({ regime: 'neutral' }), 1.5); assert.equal(A.needOf({ regime: 'risk_off', need: 2.5 }), 2.5);
  assert.ok(SB.calcLines({ board: r.board, regime: r.regime, need: r.need, calc: r.calc }, 'KRW-AAA').includes('기준 2점 → 기준보다 +0.6'));
  // ⭐ 줄 (기준 +1.5 이상)
  assert.ok(SB.calcLines({ board: [{ market: 'M', total: 3.6 }], regime: 'risk_off', need: 2, calc: { M: { s: [], nd: [] } } }, 'M').includes('기준 2점 → 기준보다 +1.6 (⭐)'));
});

test('📏 계산 보기: 코드 점검만 한 회의(분위기 판정 전) · 예전 회의(계산 기록 없음) · 깨진 값은 빼고 그림', async () => {
  const calls = [], llm = { async ask({ who }) { calls.push(who); throw new Error('불리면 안 됨'); } };
  const pick = m => ({ market: m, name: m.slice(4), ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf: { m5: { atrPct: 0.4 } }, q: -20, sim: null, book: null }); // 코드 −10 + AI 최고 가정 6 → 1점 못 닿음
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', style: 'scalp' }, snap: { picks: [pick('KRW-A'), pick('KRW-B')], market: {} }, weights: {}, tapeRead: async () => ({ summary: '', items: [{ market: 'KRW-A', score: 1 }], data: {} }), codeVeto: () => null };
  const r = await A.runResearch(llm, ctx, io());
  assert.equal(r.reason, 'precheck'); assert.equal(calls.length, 0);
  assert.deepEqual(r.pre, { min: 1 }); assert.equal(r.need, 1); assert.equal(r.needBase, 1);
  const lr = { board: r.board, regime: r.regime, pre: r.pre, need: r.need, calc: r.calc };
  assert.equal(SB.boardHead(lr), '코드 점수만 · 분위기 판정 전');
  const L = SB.calcLines(lr, 'KRW-A');
  assert.ok(L.every(t => !bad.test(t) && !/null/.test(t)), L.join('\n'));
  assert.ok(L.some(t => /^· 하준 \+1 × 성적 가중치 1 = \+1점$/.test(t)), L.join('\n'));
  assert.ok(L.includes('차트 품질 점수 q −20 × 0.5 = −10점'), L.join('\n'));
  assert.ok(L.some(t => /^코드 점수 합 −\d+(\.\d+)?점 \+ AI 직원이 평소 주는 높은 점수 \+\d+(\.\d+)?점 = −[\d.]+점$/.test(t)), L.join('\n'));
  assert.ok(L.some(t => /^가장 낮은 기준 1점까지 −[\d.]+ → AI 회의 안 함 \(AI 0원\)$/.test(t)), L.join('\n'));
  assert.ok(!L.some(t => /시장 분위기/.test(t)), '분위기 판정 전이라 분위기 줄 없음');
  // 예전 회의 (calc 없음) · 없는 후보 · 깨진 칸
  assert.match(SB.calcLines({ board: [{ market: 'M', total: 1.2 }], regime: 'neutral' }, 'M')[0], /합계 \+1\.2점 · 계산 기록이 없는 회의예요/);
  assert.deepEqual(SB.calcLines({ board: [] }, 'M'), ['이 후보 기록이 없어요']);
  const W = SB.calcLines({ board: [{ market: 'M', total: 1 }], regime: 'risk_on', calc: { M: { s: [['TARO', 'x', 1, 1, 1], ['NOVA', 1, 1, 1, 1], null], nd: [3, 'VIBE'], q: [null, 0.5], kn: [0.2, 'a'] } } }, 'M');
  assert.ok(W.every(t => !bad.test(t)), W.join('\n'));
  assert.equal(W[0], '직원 점수: 자료 있는 직원 1명 (자료 없는 영민 빼고)');
  assert.equal(SB.boardHead(null), '');
  assert.equal(SB.boardHead({ regime: 'neutral' }), '시장 분위기 중립 · 기준 1.5점');
  // ♻ 재사용: 분 수 모르면 '아까'
  assert.ok(SB.calcLines({ board: [{ market: 'M', total: 1 }], regime: 'neutral', vr: { r: 1 }, calc: { M: { s: [], nd: [] } } }, 'M').includes('시장 분위기: 중립 (영민 · ♻ 아까 판단 재사용)'));
  // ♻ reuseOr 가 몇 분 전인지 남김
  const cache = new Map([['VIBE', { at: Date.now() - 12 * 60e3, markets: ['KRW-A'], r: { summary: '조심', regime: 'risk_off', items: [] } }]]);
  const v = await A.reuseOr({ snap: { picks: [{ market: 'KRW-A' }] }, cfg: { reuseMin: 30 }, reuse: { get: k => cache.get(k), set: () => {} } }, 'VIBE', async () => { throw new Error('안 부름'); });
  assert.equal(v.reused, true); assert.equal(v.ago, 12);
});

test('② 기준 점수 검사: 위험 회피 날 1~2점 후보(기준 2점이 막은 것) 답 · 모자라면 "아직 판단 못 함" · 영민 두 번 깎임 · 같은 기준이었다면', () => {
  reset();
  try {
    const now = ms('2026-12-20', 9);
    // 모자람
    const few = SB.barCheck([], now, [], {});
    assert.equal(few.q.ans, 'wait'); assert.match(few.q.txt, /^아직 판단 못 함 \(위험 회피 날 합계 1~2점 후보 묶음 0\/20개 · 날짜 0\/8일\)$/);
    // 10일 × (위험 회피 1.3·1.6점 후보 xr −0.5 ± · 위험 선호 VIBE 0.5) → 예: 손해를 막음
    const rows = [];
    for (let i = 0; i < 10; i++) {
      const d = SB.dayAdd('2026-12-05', i);
      for (let j = 0; j < 3; j++) rows.push(row({ at: at(d, 10 + j), m: `KRW-O${i}${j}`, total: 1.3 + j * 0.3, need: 2, nb: 2, xr: +(-0.5 + (j - 1) * 0.1 + (i % 2) * 0.05).toFixed(3), vibe: -1 }));
      for (let j = 0; j < 3; j++) rows.push(row({ at: at(d, 14 + j), m: `KRW-N${i}${j}`, total: 1.4 + j * 0.2, need: 1, nb: 1, xr: 0.1, vibe: 0.5 }));
    }
    const ck = SB.barCheck(rows, now, [], {});
    assert.equal(ck.q.ans, 'yes', JSON.stringify(ck.q)); assert.match(ck.q.txt, /^예: 기준 2점이 막은 후보\(합계 1~2점\)를 샀다면 날짜 평균 −0\.\d+% \(비용 뺌 · 10일 · t −\d+(\.\d+)?\) → 올린 기준이 손해를 막았어요$/);
    assert.equal(ck.roll, 10, '요약 전이라 기록에서 바로');
    assert.deepEqual([ck.vibe.off, ck.vibe.other, ck.vibe.dbl], [-1, 0.5, true]);
    const ro = ck.regs.risk_off;
    assert.deepEqual(ro.meta.flat, [30, 20, 10]); // 1.3·1.6·1.9점 회의: 1.25점 기준이면 3번 · 1.5점 2번 · 1.75점 1번 (날마다) assert.equal(ro.meta.pass, 0); assert.equal(ro.meta.meet, 30);
    assert.equal(ro.bands.find(b => b.id === 'far').n, 10); assert.equal(ro.bands.find(b => b.id === 'near').n, 20); // 1.3점 = 기준 −0.7 · 1.6·1.9점 = 기준 −0.5~0
    assert.equal(ro.abs.find(b => b.id === 'a1').n, 10); assert.equal(ro.abs.find(b => b.id === 'a15').n, 20);
    // + 면 '아니요' · 섞이면 '분명하지 않음'
    const flip = rows.map(p => (p.need === 2 ? { ...p, xr: -p.xr } : p));
    assert.equal(SB.barCheck(flip, now, [], {}).q.ans, 'no');
    const mix = rows.map((p, i) => (p.need === 2 ? { ...p, xr: i % 4 < 2 ? 0.6 : -0.6 } : p));
    assert.equal(SB.barCheck(mix, now, [], {}).q.ans, 'flat');
    assert.ok(!bad.test(SB.barKit({}, rows, now).join(' ')));
  } finally { reset(); }
});

test('기본 기준(needBase)으로 묶음: 🧮 점수대 · 🔍 구조 매수 문턱 아래 · 🔍 검사팀 문턱 위 · ⭐ 점수대 · 🩳 — 브레이크로 막힌 줄이 "문턱 아래"로 안 넘어감', async () => {
  assert.equal(N.nbOf({ need: 2.5, needBase: 2 }), 2); assert.equal(N.nbOf({ need: 1.5 }), 1.5); assert.equal(N.nbOf({}), null);
  // 🧮 점수대: 기본 기준으로 total − needBase
  const list = Array.from({ length: 40 }, (_, i) => ({ src: 'TEAM', at: new Date(Date.parse('2026-12-01T00:00:00Z') + i * 2 * 3600e3).toISOString(), market: `KRW-Q${i}`, total: 2.2, need: 2.5, needBase: 2, xr: 0.1, parts: {} }));
  const st = N.replayStats(list);
  assert.equal(st.nAbove, 40, '브레이크로 막혔어도 기본 기준 위');
  // ⭐ 점수대 (예전 끄기 규칙 그대로): 실제 기준이 올라가도 ⭐는 기본 기준 +1.5
  const sb = J.scoreBands({ feePct: 0.04, slippagePct: 0.05 }, 600, [...Array(20)].map(() => ({ src: 'TEAM', total: 3.6, need: 2.5, needBase: 2, ret: 0.3, xr: 0.2 })));
  assert.equal(sb.strong.n, 20); assert.equal(sb.pass.n, 0);
  // 소스: 🔍 구조 매수 · 🔍 검사팀 · 🩳 · 📐 xrBands 가 기본 기준을 씀
  const R = read('js/rescue.js'), I = read('js/inspect.js'), SH = read('js/shortshadow.js'), SL = read('js/scorelearn.js');
  assert.match(R, /const below = p => fin\(p\?\.total\) && nbOf\(p\) != null && p\.total < nbOf\(p\);/);
  assert.match(I, /nbOf\(p\) == null \|\| p\.total < nbOf\(p\)/);
  assert.match(SH, /const nb = p => \(fin\(p\?\.needBase\) \? p\.needBase : p\?\.need\);/);
  assert.match(SL, /p\.needBase !== p\.need \? \{ \.\.\.p, need: p\.needBase \}/);
});

test('엔진 연결 (소스): 실제 기준 needOf · 점수판 줄에 need·needBase·fb(같은 기준이었다면) · 작전·맛보기도 실제 기준 · 회의에 bar · 틱 · ⭐ 문', () => {
  const E = read('js/engine.js'), AG = read('js/agents.js');
  assert.ok(!/scoreNeed\(res\.regime\)\s*\+|>= scoreNeed\(res\.regime\)|needS = scoreNeed|- scoreNeed\(res\.regime\)/.test(E), '실제 기준은 needOf');
  assert.match(E, /const need = needOf\(res\), needBase = scoreNeed\(res\.regime\);/);
  assert.match(E, /total: tt, need, needBase, \.\.\.\(b\.market === topM \? \{ fb: fbOf\(tt\) \} : \{\}\), src: 'TEAM'/);
  assert.match(E, /tt <= -needBase \? 'AVOID'/);
  assert.equal((E.match(/\.\.\.\(Number\.isFinite\(w\.need\) \? \{ need: w\.need \} : \{\}\)/g) || []).length, 2);
  assert.match(E, /regime: r\.regime, \.\.\.\(Number\.isFinite\(r\.need\) \? \{ need: r\.need \} : \{\}\), decision: 'BUY', strong: true, forceProbe: true/);
  assert.match(E, /bar: this\.barOf\(\),/); assert.match(E, /this\.barTick\(\); \/\/ 📏/);
  assert.match(E, /return SB\.starGate\(this\.cfg, old\);/);
  assert.match(AG, /\.\.\.\(Number\.isFinite\(out\.need\) \? \{ need: out\.need \} : \{\}\)/);
  assert.match(AG, /const needN = \+\(needBase \+ bAdd \+ apV\.need\)\.toFixed\(2\);/); // 🏜 v228.43 원래 기준 needN (가뭄 모드면 need 만 낮춤)
  // 화면: 줄 누르면 계산 · 코드 점검 회의 머리 · 카드 · ⚙
  const M = read('js/main.js'), H = read('index.html');
  assert.match(M, /data-calc="\$\{esc\(b\.market\)\}"/); assert.match(M, /calcLines\(r, b\.market\)\.map\(esc\)/); assert.match(M, /boardHead\(r\)/);
  assert.match(M, /\$\('#board'\)\?\.addEventListener\('click', calcToggle\)/);
  assert.match(H, /<div id="barcard"><\/div>/); assert.match(H, /<select name="passBrake"><option value="auto">/);
  assert.equal(S.DEFAULT_SETTINGS.passBrake, 'auto'); assert.equal(S.SHRINK_FLOOR.scoreDaily, 60);
  assert.match(read('sw.js'), /'js\/scorebar\.js'/); assert.match(read('sw.js'), /^const V = 'pt-v228.279';$/m);
});

test('💾 백업: 하루 요약·브레이크 상태는 들어가고 키·비밀번호는 안 들어감 · 저장 공간이 꽉 차면 하루 요약은 오래된 날부터 (60일 바닥)', () => {
  const m = new Map([['pt.scoreDaily', JSON.stringify([{ d: '2026-12-01', r: {} }])], ['pt.scoreBar', JSON.stringify({ v: 1, last: '2026-12-01' })], ['pt.settings', JSON.stringify({ claudeKey: 'sk-x', relayKey: 'pw', bithumbKey: 'k', bithumbSecret: 's', passBrake: 'shadow' })]]);
  const ls = { getItem: k => m.get(k) ?? null, key: i => [...m.keys()][i], get length() { return m.size; } };
  const b = makeBackup(ls, Date.parse('2026-12-20T00:00:00Z'));
  assert.ok(b.data.scoreDaily && b.data.scoreBar);
  assert.equal(JSON.parse(b.data.settings).passBrake, 'shadow');
  assert.doesNotMatch(JSON.stringify(b), /sk-x|"pw"|bithumbSecret|claudeKey|relayKey/);
  assert.ok(Object.keys(S.SHRINK_FLOOR).includes('scoreDaily'));
});

test('📋 영민 장치: 기준 점수 → 실제 기준(🛑 포함) · 코드 점검 회의는 "분위기 판정 전" · 📏·🛑 줄', async () => {
  reset();
  try {
    const { jobRows } = await import('../../app/js/jobs.js');
    const cfg = { ...S.DEFAULT_SETTINGS, barLow: 'off' };
    const dev = id => jobRows(cfg, { today: '2026-12-20' }, ms('2026-12-20', 9)).find(r => r.key === 'VIBE').devices.find(d => d.id === id);
    S.save('lastResult', { at: 1, regime: 'risk_off', need: 2.5, needBase: 2, board: [] });
    assert.equal(dev('need').state, '위험 회피'); assert.equal(dev('need').num, '토론 기준 점수 +2.5 (기본 2 + 🛑 0.5)');
    S.save('lastResult', { at: 1, regime: 'risk_on', pre: {}, board: [] });
    assert.equal(dev('need').state, '분위기 판정 전');
    S.save('lastResult', { at: 1, regime: 'neutral', board: [] });
    assert.equal(dev('need').num, '토론 기준 점수 +1.5');
    for (const id of ['barcheck', 'passbrake']) { const x = dev(id); assert.ok(x && x.state && !bad.test(`${x.state} ${x.num}`), id); }
  } finally { reset(); }
});

// ── v169 검사 결과 반영 ──
test('S1: ⚙ 가산점 끔 → 하루 틱이 ⭐를 "성적 나빠서" 잠그지 않음 → ⚙ 다시 켜면 ⭐는 예전 규칙대로', () => {
  reset();
  try {
    S.save('preds', seedDays('2026-11-01', 11));
    const cfg = { ...S.DEFAULT_SETTINGS, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', strongBonus: false, passBrake: 'auto' };
    // 엔진처럼 예전 규칙을 그대로 넘김 (strongOn 은 ⚙ 끔이면 false)
    const r = SB.barTick(cfg, ms('2026-11-11', 9), { oldOn: () => J.strongOn(cfg) });
    assert.equal(r.star, null, '⚙ 끔 때문에 꺼진 건 ⭐ 잠금 아님');
    assert.ok(!SB.barState().star?.off);
    assert.ok(!(SB.barState().hist || []).some(h => h.g === 'star'), '거짓 알림 기록 없음');
    assert.equal(SB.starGate({ strongBonus: true, passBrake: 'auto' }, true), true, '⚙ 다시 켜면 예전 규칙대로 켜짐');
    assert.equal(SB.starGate(cfg, true), false, '⚙ 끔이면 여전히 꺼짐');
    // ⚙ 켜짐 + 예전 규칙이 끄면 → 지금처럼 잠금 (끄기는 쉬워지기만)
    S.save('scoreBar', { ...SB.barState(), chk: null });
    const r2 = SB.barTick({ ...cfg, strongBonus: true }, ms('2026-11-12', 9), { oldOn: () => false });
    assert.equal(r2.star?.why, 'old'); assert.equal(SB.barState().star.off, true);
  } finally { reset(); }
});

test('UI-1: 백업으로 들어온 이상한 저장값이 🛑 카드·⭐ 줄·📸 줄에 HTML로 안 들어감', () => {
  reset();
  try {
    const x = '<img src=x onerror="window.__pwn=1">';
    const chk = { day: '2026-11-12', B: x, n: x, m: -0.3, t: -4, crit: x, vs: 0, vsB: 3, bad: true, lo: true, loB: x, loM: 0.1 };
    S.save('scoreBar', { v: 1, last: '2026-11-11', br: { risk_off: { b: 0.5, up: x, dn: x, chk } }, star: { off: true, why: 'xr', at: 1, chk: { n: x, B: x, m: 0.1 } }, hist: [] });
    S.save('scoreDaily', [{ d: '2026-11-11', r: { risk_off: { p0: [x, x, x], m: [x, x, x, x, x], v: [x, x] } } }]);
    const card = SB.barCard([], { passBrake: 'auto' }, ms('2026-11-12', 9));
    assert.ok(!card.includes('<img'), card.slice(0, 400));
    assert.ok(!/onerror/.test(card));
    const k = SB.brakeKit({ passBrake: 'auto' }).join(' ');
    assert.ok(!k.includes('<img'), k);
  } finally { reset(); }
});

test('UI-5 · UI-6: 기준과 같으면 "기준과 같음 (통과)" · 날짜 모자라면 t 기준 대신 "날짜 모자람" · 📸 줄에 분위기 이름', () => {
  reset();
  try {
    const r = { board: [{ market: 'KRW-B', total: 2.5 }], calc: { 'KRW-B': { s: [], nd: [], q: [0, 0.5] } }, need: 2.5, needBase: 2.5, regime: 'risk_off' };
    const L = SB.calcLines(r, 'KRW-B').join(' ');
    assert.match(L, /기준과 같음 \(통과\)/); assert.ok(!/기준보다 0\b/.test(L), L);
    S.save('scoreBar', { v: 1, br: { risk_on: { b: 0, chk: { day: '2026-11-12', B: 2, n: 5, m: 0.1, t: -1, crit: 106.1, vs: 0, vsB: 0, bad: false } }, risk_off: { b: 0, chk: { day: '2026-11-12', B: 9, n: 25, m: -0.4, t: -1, crit: 3.3, vs: 0, vsB: 3, bad: false } } } });
    const card = SB.barCard([], { passBrake: 'auto' }, ms('2026-11-12', 9));
    assert.ok(!card.includes('106.1'), '날짜 2일이면 −106.1 같은 기준 안 보임');
    assert.match(card, /올림 기준: 날짜 모자람/); assert.match(card, /올림 기준 ≤ −3\.3/);
    assert.match(SB.brakeKit({ passBrake: 'auto' })[1], /2026-11-12 확인 · 위험 회피 통과 구간 9일 −0\.4%/, '같은 날이면 가장 나쁜 분위기');
  } finally { reset(); }
});

test('UI-4 · DOC-1: 재회의는 앞 회의 분위기 재사용(♻ 아까) · README 는 트레이딩 탭', () => {
  const A0 = read('js/agents.js');
  assert.match(A0, /const vr = pr \? \{ r: 1, ago: null \}/);
  assert.equal(SB.calcLines({ board: [{ market: 'KRW-B', total: 1 }], calc: { 'KRW-B': { s: [], nd: [], q: [0, 0.5] } }, need: 2, needBase: 2, regime: 'risk_off', vr: { r: 1, ago: null } }, 'KRW-B').some(l => /♻ 아까 판단 재사용/.test(l)), true);
  const R = read('README.md');
  assert.match(R, /트레이딩 탭 '최근 분석 후보'/); assert.ok(!/회의 탭 '최근 분석 후보'/.test(R));
});
