// 🎓 v215 유진 공부 순환: 📚 시험대 · 📝 엿보기 없는 시험 · 🔁 오답노트 · 📊 카드 성적표
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const D = await import('../../app/js/deskstudy.js');
const D2 = await import('../../app/js/deskstudy2.js');
const DU = await import('../../app/js/deskui.js');
const { Engine } = await import('../../app/js/engine.js');
const SB_WICK = 21 * 60e3;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const NOW = Date.UTC(2026, 11, 20, 12, 0, 0);
function series(seed, days = 32, now = NOW, u = 5) {
  const n = Math.floor(days * 1440 / u), t0 = Math.floor(now / 60e3 / u) * u - n * u;
  const t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), v = new Float64Array(n);
  let p = 100, s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) { t[i] = t0 + i * u; o[i] = p; p *= 1 + (R() - 0.5) * 0.008; c[i] = p; h[i] = Math.max(o[i], c[i]) * (1 + R() * 0.002); l[i] = Math.min(o[i], c[i]) * (1 - R() * 0.002); v[i] = 1e6 * (0.5 + R()); }
  return { n, t, o, h, l, c, v, u };
}
const drain = g => { let r; do { r = g.next(); } while (!r.done); return r.value; };

// ── 📝 엿보기 없음 ────────────────────────────────────────────────────────
test('📝 시험 구간(최근 7일)은 배우기에 안 씀: 시험 구간 봉을 바꿔도 배우기 줄·배운 묶음이 같음', () => {
  const A = series(7), B = series(11);
  const r1 = drain(D.benchGen({ 'KRW-A': { S5: A, cost: 0.2 }, 'KRW-B': { S5: B, cost: 0.2 } }, { now: NOW }));
  assert.ok(r1.trades.some(x => x.ex === 1) && r1.trades.some(x => x.ex === 0), '배우기·시험 둘 다 있음');
  const exFrom = NOW - 7 * 86400e3;
  assert.equal(r1.exFrom, exFrom);
  for (const x of r1.trades) if (x.ex === 0) assert.ok(x.t < exFrom, '배우기 줄은 시험 전'); else assert.ok(x.t >= exFrom);
  // 시험 구간 봉을 크게 바꿈 (값 ×1.3 · 흔들기)
  const mut = S => { const X = { ...S, o: S.o.slice(), h: S.h.slice(), l: S.l.slice(), c: S.c.slice(), v: S.v.slice() }; for (let i = 0; i < S.n; i++) if (S.t[i] * 60e3 >= exFrom) { const k = 1.3 + (i % 7) * 0.01; X.o[i] *= k; X.h[i] *= k * 1.01; X.l[i] *= k * 0.99; X.c[i] *= k; X.v[i] *= 3; } return X; };
  const r2 = drain(D.benchGen({ 'KRW-A': { S5: mut(A), cost: 0.2 }, 'KRW-B': { S5: mut(B), cost: 0.2 } }, { now: NOW }));
  const L = r => JSON.stringify(r.trades.filter(x => x.ex === 0));
  assert.equal(L(r2), L(r1), '배우기 줄 그대로');
  assert.deepEqual([...D.learnSet(r2.trades)].sort(), [...D.learnSet(r1.trades)].sort(), '배운 묶음 그대로');
  assert.notEqual(JSON.stringify(r2.trades.filter(x => x.ex === 1)), JSON.stringify(r1.trades.filter(x => x.ex === 1)), '시험 줄은 바뀜');
});
test('📝 봉 묶기: 닫힌 묶음만 · 끝 시각까지 닫힌 봉 번호', () => {
  const S = series(3, 1, NOW, 5), H = D.aggCols(S, 60);
  assert.ok(H.n >= 23 && H.n <= 24);
  for (let j = 0; j < H.n; j++) assert.equal(H.t[j] % 60, 0);
  // 마지막 묶음이 덜 찼으면 빠짐
  const cut = { ...S, n: S.n - 3, t: S.t.subarray(0, S.n - 3), o: S.o.subarray(0, S.n - 3), h: S.h.subarray(0, S.n - 3), l: S.l.subarray(0, S.n - 3), c: S.c.subarray(0, S.n - 3), v: S.v.subarray(0, S.n - 3) };
  const H2 = D.aggCols(cut, 60); assert.ok(H2.t[H2.n - 1] + 60 <= cut.t[cut.n - 1] + 5, '덜 찬 마지막 시간봉은 없음');
  const E = H.t[5] + 59; assert.equal(D.closedIdx(H, E), 4, '아직 안 닫힌 봉은 안 씀'); assert.equal(D.closedIdx(H, H.t[5] + 60), 5);
});

// ── ⏱ 시간 나누기 ──────────────────────────────────────────────────────────
test('⏱ 한 조각 ≤ 30ms · 쉴 때만 · 멈추면 null', async () => {
  let clk = 0, steps = 0; const slices = [], queue = [];
  function* g() { for (let i = 0; i < 20; i++) { clk += 10; steps++; yield i; } return 'done'; }
  const sched = (fn, ms) => queue.push({ fn, ms });
  let idle = true;
  const p = D.runSliced(g(), { budget: 30, clock: () => clk, sched, idle: () => idle, onSlice: ms => slices.push(ms) });
  // 첫 조각 전에 쉬지 않음 상태로 바꿔 봄
  idle = false; queue.shift().fn(); assert.equal(steps, 0, '쉴 때가 아니면 안 돌림'); assert.equal(queue.at(-1).ms, D.SB.pauseMs, '잠깐 쉬었다 다시');
  idle = true; while (queue.length) queue.shift().fn();
  assert.equal(await p, 'done');
  assert.ok(slices.length >= 6 && slices.every(ms => ms <= 30), `조각 ${slices.join(',')}`);
  let stopNow = false; const q2 = []; const p2 = D.runSliced(g(), { clock: () => clk, sched: (fn, ms) => q2.push(fn), stop: () => stopNow });
  q2.shift()(); stopNow = true; while (q2.length) q2.shift()();
  assert.equal(await p2, null);
  // 실제 시험대 생성기도 한 걸음이 작음 (봉 계산 한 번 · 기술 300봉)
  const gen = D.benchGen({ 'KRW-A': { S5: series(5), cost: 0.2 } }, { now: NOW }); let mx = 0, r;
  do { const t0 = performance.now(); r = gen.next(); mx = Math.max(mx, performance.now() - t0); } while (!r.done);
  assert.ok(mx < 120, `한 걸음 ${mx}ms`);
});

// ── 필터 시험 계산 ────────────────────────────────────────────────────────
const exRows = (o = {}) => {
  const rows = [], N = o.n || 90, t0 = NOW - 7 * 86400e3;
  for (let i = 0; i < N; i++) { const bad = o.bad(i), r = bad ? o.rb + ((i * 37) % 11 - 5) * 0.02 : o.rg + ((i * 13) % 9 - 4) * 0.02; rows.push({ m: 'KRW-A', id: 'tt', t: t0 + i * 6e5, r, ex: 1, lv: bad ? 1 : 0 }); }
  return rows;
};
test('🔊 필터 시험: 뺀 신호가 확실히 나쁘면 합격 · 아무거나 빼면 떨어짐 · 절반 넘게 줄이면 크게 좋아져야', () => {
  const good = D.filterExam(exRows({ bad: i => i % 3 === 0, rb: -0.6, rg: 0.1 }), 'f_vol');
  assert.equal(good.pass, true, good.why); assert.ok(good.imp > 0 && good.t >= 2 && good.cut < 0.5);
  const rnd = D.filterExam(exRows({ bad: i => i % 3 === 0, rb: -0.2, rg: -0.2 }), 'f_vol');
  assert.equal(rnd.pass, false, '같은 질의 신호를 빼면 떨어짐'); assert.equal(rnd.judged, true);
  const many = D.filterExam(exRows({ bad: i => i % 4 !== 0, rb: -0.05, rg: 0.04 }), 'f_vol');
  assert.equal(many.pass, false); assert.match(many.why, /줄어듦|t /);
  const bigOk = D.filterExam(exRows({ bad: i => i % 4 !== 0, rb: -0.6, rg: 0.3 }), 'f_vol');
  assert.equal(bigOk.pass, true, `${bigOk.why} (절반 넘게 줄어도 0.15%p↑ 좋아지면 됨)`);
  const few = D.filterExam(exRows({ n: 8, bad: i => i % 2, rb: -1, rg: 1 }), 'f_vol');
  assert.equal(few.pass, false); assert.equal(few.judged, false, '줄 부족은 판정 안 함');
  // 배우기 줄(ex 0)은 시험에 안 들어감
  const mix = [...exRows({ bad: i => i % 3 === 0, rb: -0.6, rg: 0.1 }), ...exRows({ bad: () => true, rb: 5, rg: 5 }).map(x => ({ ...x, ex: 0 }))];
  assert.equal(D.filterExam(mix, 'f_vol').n, 90);
  assert.equal(D.FILTER_HIT.f_tr({ tr: 'dd' }), true); assert.equal(D.FILTER_HIT.f_tr({ tr: 'du' }), false);
  assert.equal(D.FILTER_HIT.f_rg({ rg: '횡보장', fam: 'A' }), true); assert.equal(D.FILTER_HIT.f_rg({ rg: '급락장', fam: 'E' }), true); assert.equal(D.FILTER_HIT.f_rg({ rg: '추세장', fam: 'A' }), false);
});
test('📝 변형 시험: 배우기 평균 > 0 이어야 후보 · 시험 t ≥ 2 · 코인마다 줄인 값', () => {
  const rows = []; const t0 = NOW - 30 * 86400e3;
  for (let i = 0; i < 40; i++) rows.push({ m: i % 2 ? 'KRW-A' : 'KRW-B', id: 'tt', st: 0.6, t: t0 + i * 3600e3, r: 0.3 + (i % 5 - 2) * 0.05, ex: 0 });
  for (let i = 0; i < 40; i++) rows.push({ m: i % 2 ? 'KRW-A' : 'KRW-B', id: 'tt', st: 0.6, t: NOW - 6 * 86400e3 + i * 3600e3, r: 0.25 + (i % 5 - 2) * 0.05, ex: 1 });
  rows.push({ m: 'KRW-A', id: 'tt', st: 0.3, t: NOW - 3600e3, r: -5, ex: 1 }); // 세기 낮은 줄은 s5 변형에 안 들어감
  const e = D.varExam(rows, 'v_tt_s5'); assert.equal(e.pass, true, e.why); assert.equal(e.exam.n, 40); assert.ok(e.coins['KRW-A'] > 0);
  const bad = D.varExam(rows.map(x => (x.ex === 0 ? { ...x, r: -0.3 } : x)), 'v_tt_s5'); assert.equal(bad.pass, false); assert.match(bad.why, /배우기/);
});

// ── 승급 · 벤치 · 되돌림 ──────────────────────────────────────────────────
test('🌗 승급: 합격 → 반무게 → 실전 20번 합계 ≥ 0 온무게 · < 0 벤치 · 다시 시험 떨어지면 벤치 · 벤치도 합격하면 반무게', () => {
  let { it, change } = D.applyExam({ id: 'f_tr', st: 'test' }, { pass: true, judged: true, why: 'ok' }, 1000);
  assert.equal(it.st, 'half'); assert.equal(change, 'pass'); assert.equal(D.weightOf(it), 0.5);
  const rows = Array.from({ length: 20 }, (_, i) => ({ t: 2000 + i, pct: i % 2 ? 0.3 : -0.2, sx: ['f_tr'] }));
  let r = D.liveStep(it, rows.slice(0, 19), 3000); assert.equal(r.it.st, 'half', '19번이면 그대로');
  r = D.liveStep(it, rows, 3000); assert.equal(r.it.st, 'full'); assert.equal(D.weightOf(r.it), 1);
  const lose = D.liveStep(it, rows.map(x => ({ ...x, pct: -0.1 })), 3000); assert.equal(lose.it.st, 'bench'); assert.equal(D.weightOf(lose.it), 0);
  const deg = D.applyExam(r.it, { pass: false, judged: true, why: '시험 평균 ≤ 0' }, 9000); assert.equal(deg.it.st, 'bench'); assert.equal(deg.change, 'bench');
  const keep = D.applyExam(r.it, { pass: false, judged: false, why: '시험 줄 3/12' }, 9000); assert.equal(keep.it.st, 'full', '줄 부족은 그대로');
  assert.equal(D.examDue(keep.it, 9001), true, '판정 못 했으면 다음 공부 때 다시');
  const back = D.applyExam(deg.it, { pass: true, judged: true }, 10000); assert.equal(back.it.st, 'half');
  assert.equal(D.examDue({ examAt: 0 + 1, ex: { j: true } }, 1 + 7 * 86400e3), true, '매주 다시 시험');
  assert.equal(D.examDue({ examAt: 1, ex: { j: true } }, 86400e3), false);
});
test('🔁 오답노트: (기술, 원인) 8번↑ 합계 < 0 → ×0.5 · 그 뒤 8번 합계 ≥ 0 → 되돌림', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ t: 100 + i, pct: -0.3, tk: ['tt'], causes: ['trend'] }));
  let { dw, changes } = D.dwStep({}, rows.slice(0, 7), 200); assert.equal(changes.length, 0, '7번이면 아직');
  ({ dw, changes } = D.dwStep({}, rows, 200)); assert.ok(dw['tt|trend']); assert.equal(changes[0].kind, 'down');
  const later = [...rows, ...Array.from({ length: 8 }, (_, i) => ({ t: 300 + i, pct: 0.2, tk: ['tt'], causes: ['trend'] }))];
  const b = D.dwStep(dw, later, 400); assert.equal(b.dw['tt|trend'], undefined); assert.equal(b.changes.at(-1).kind, 'back');
  const w = D.dwStep({}, rows.map(r => ({ ...r, causes: ['wick'] })), 200); assert.deepEqual(w.dw, {}, '꼬리 손절은 산 때 모르니 줄이지 않음');
});
test('🔁 부검 분류: 꼬리 손절 · 펌핑 · 늦은 진입 · 추세 역행 · 장세 · 거래대금 · 호가/미끄러짐', () => {
  const T = { pct: -1.1, why: '손절', entry: 100 };
  assert.equal(D.autopsyOf(T, {}, { hi: 100.2 }).main, 'wick');
  assert.equal(D.autopsyOf(T, {}, { hi: 99 }).main, 'etc');
  assert.equal(D.autopsyOf({ ...T, why: '시간' }, { dc: 1 }, { hi: 101 }).main, 'pump', '손절 아니면 꼬리 아님');
  assert.equal(D.autopsyOf(T, { late: 0.4 }, {}).main, 'late');
  assert.equal(D.autopsyOf(T, { tr1: 'd', tr4: 'u' }, {}).main, 'trend');
  assert.equal(D.autopsyOf(T, { rg: '횡보장', f: 'ABC' }, {}).main, 'regime');
  assert.equal(D.autopsyOf(T, { rg: '횡보장', f: 'BCE' }, {}).main, 'etc', '횡보장이라도 A 없으면 장세 탓 아님');
  assert.equal(D.autopsyOf(T, { lv: 1 }, {}).main, 'vol');
  assert.equal(D.autopsyOf(T, { sp: 0.3 }, {}).main, 'slip');
  assert.equal(D.autopsyOf(T, { ask: 99.5 }, {}).main, 'slip', '산 값이 호가보다 0.1%↑ 비쌈');
  const w = D.autopsyOf({ ...T, pct: 0.5 }, { lv: 1 }, {}); assert.equal(w.win, true); assert.equal(w.main, ''); assert.deepEqual(w.causes, ['vol']);
  assert.equal(D.topCause([{ t: NOW, win: false, main: 'late' }, { t: NOW, win: false, main: 'late' }, { t: NOW, win: false, main: 'vol' }], NOW).k, 'late');
});

// ── 실전 관문 ─────────────────────────────────────────────────────────────
test('🚦 관문: 승급 없으면 가족 그대로 · 반무게 변형은 혼자 못 켬 · 필터 온무게 막음 · 반무게는 더 엄격', () => {
  const f = { A: false, B: true, C: false, D: true, E: false, F: true, G: false }, fv = { A: [], B: ['B'], C: [], D: ['D', 'tt'], E: [], G: [] };
  const items = Object.fromEntries(D.SB_ITEMS.map(x => [x.id, { id: x.id, st: 'test' }]));
  let g = D.studyGate({ f, fv, tech: { tt: 'tt' }, ctx: { tr: 'dd', rg: '횡보장', dc: 1, lv5: 1 }, items });
  assert.deepEqual(g.f, f, '시험대만 있으면 아무것도 안 바뀜'); assert.equal(g.no, ''); assert.equal(g.strict, 0);
  const half = { ...items, v_pv_s5: { st: 'half' }, v_pv_s7: { st: 'half' } };
  const h1 = { id: 'pv', vote: 'pv', sx: 'v_pv_s5' }, h2 = { id: 'pv', vote: 'pv2', sx: 'v_pv_s7' };
  g = D.studyGate({ f, fv, extra: { A: [h1] }, items: half }); assert.equal(g.f.A, false, '반무게 하나는 0.5 → 못 켬');
  g = D.studyGate({ f, fv, extra: { A: [h1, h2] }, items: half }); assert.equal(g.f.A, true, '반무게 둘 = 1'); assert.ok(g.used.includes('v_pv_s5'));
  g = D.studyGate({ f, fv, extra: { A: [h1] }, items: { ...half, v_pv_s5: { st: 'full' } } }); assert.equal(g.f.A, true);
  g = D.studyGate({ f, fv, ctx: { tr: 'dd' }, items: { ...items, f_tr: { st: 'full' } } }); assert.match(g.no, /둘 다 내림/);
  g = D.studyGate({ f, fv, ctx: { tr: 'dd' }, items: { ...items, f_tr: { st: 'half' } } }); assert.equal(g.no, ''); assert.equal(g.strict, 1);
  g = D.studyGate({ f, fv, ctx: { dc: 1 }, items: { ...items, f_dc: { st: 'full' } } }); assert.match(g.no, /따로/);
  const fA = { ...f, A: true }, fvA = { ...fv, A: ['bo'] };
  g = D.studyGate({ f: fA, fv: fvA, ctx: { rg: '횡보장' }, items: { ...items, f_rg: { st: 'full' } } }); assert.equal(g.f.A, false, '횡보장엔 A 뺌');
  g = D.studyGate({ f: fA, fv: fvA, ctx: { rg: '추세장' }, items: { ...items, f_rg: { st: 'full' } } }); assert.equal(g.f.A, true);
  g = D.studyGate({ f, fv, tech: { tt: 'tt' }, tf: { tt: '5m' }, ctx: { lv5: 1 }, items: { ...items, f_vol: { st: 'full' } } }); assert.equal(g.f.D, true, 'D 의 다른 표(D)는 남음'); assert.deepEqual(g.fv.D, ['D']);
  g = D.studyGate({ f: { ...f, D: true }, fv: { ...fv, D: ['tt'] }, tech: { tt: 'tt' }, ctx: { causes: ['trend'] }, dw: { 'tt|trend': { at: 1 } }, items }); assert.equal(g.f.D, false, '오답노트 ×0.5 로 혼자 못 켬');
  assert.equal(g.f.F, true, 'F 는 그대로');
});
test('🎈 따로 노는 펌핑: 빗썸만 +1%↑ · 해외 30% 못 따라옴', () => {
  const h = [0, 1, 2, 3].map(k => ({ at: NOW - (3 - k) * 60e3, up: { 'KRW-X': 100 + k * 0.05 }, bt: { 'KRW-X': 100 + k * 0.5 } }));
  assert.equal(D.decoupledOf([h], 'KRW-X', NOW), 1);
  const h2 = h.map((x, k) => ({ ...x, up: { 'KRW-X': 100 + k * 0.4 } }));
  assert.equal(D.decoupledOf([h2], 'KRW-X', NOW), 0);
  assert.equal(D.decoupledOf([h, h2], 'KRW-X', NOW), 0, '한 곳이라도 같이 움직이면 아님');
  assert.equal(D.decoupledOf([], 'KRW-X', NOW), null);
});
test('🌦 장세·추세: 오르는 봉은 추세 오름 · 급락은 급락장 · 문맥 계산기', () => {
  const S = series(9, 20, NOW, 15); for (let i = 0; i < S.n; i++) { const k = 1 + i * 0.0004; S.o[i] = 100 * k; S.c[i] = 100 * k * 1.0003; S.h[i] = S.c[i] * 1.001; S.l[i] = S.o[i] * 0.999; }
  const c = D.ctxBuilder(S)(Math.floor(NOW / 60e3)); assert.equal(c.tr1, 'u'); assert.equal(c.tr4, 'u'); assert.equal(c.tr, 'uu'); assert.ok(['추세장', '보통'].includes(c.rg));
  const Dn = { ...S, o: S.o.slice(), h: S.h.slice(), l: S.l.slice(), c: S.c.slice() }; for (let i = 0; i < S.n; i++) { const k = 1 - i * 0.0004; Dn.o[i] = 100 * k; Dn.c[i] = 100 * k * 0.9997; Dn.h[i] = Dn.o[i] * 1.001; Dn.l[i] = Dn.c[i] * 0.999; }
  const d = D.ctxBuilder(Dn)(Math.floor(NOW / 60e3)); assert.equal(d.tr, 'dd'); assert.equal(d.rg, '급락장');
});

// ── 📊 카드 ──────────────────────────────────────────────────────────────
test('📊 카드: 빈 자료여도 그림 · 데스크 카드에 붙음', () => {
  mem.clear();
  const h = D2.studyCardHtml({ now: NOW });
  assert.match(h, /오늘 공부 0 · 합격 0 · 벤치 0 · 가장 많이 진 원인: 아직 없음/);
  assert.match(h, /🧭 1시간·4시간 추세 🧪시험대/); assert.match(h, /변형 30개/);
  const s = D.sbNorm(null); s.items.v_tt_s5.st = 'half'; s.items.v_tt_s5.ex = { n: 20, m: 0.3 }; s.tech.tt = { n: 30, m: 0.1 }; D.sbDay(s, NOW, 'study', 34); D.sbDay(s, NOW, 'pass', 1);
  s.aut = [{ t: NOW, pct: -1, win: false, main: 'wick', tk: ['tt'], sx: [] }];
  const h2 = D2.studyCardHtml({ s, now: NOW });
  assert.match(h2, /오늘 공부 34 · 합격 1/); assert.match(h2, /🪡 꼬리 손절/); assert.match(h2, /🌗반무게/);
  const R = D2.studyRank(s), half = R.find(r => r.id === 'v_tt_s5'); assert.equal(half.w, 0.5); assert.equal(half.score, 0.15, '반무게 순위 점수 = 시험 평균 × 0.5');
  const card = DU.deskCardHtml({ cfg: { mode: 'paper' }, ds: { coins: [], pins: [], prof: {}, days: {}, hist: [] }, v: { rows: [] }, trades: [], now: NOW });
  assert.match(card, /🎓 유진 공부/);
});

// ── 엔진 연결 ─────────────────────────────────────────────────────────────
test('🔌 엔진: 공부 메서드 · 데스크 연결 (관문 뒤 · 산 때 표시) · 오답노트 한 바퀴', async () => {
  mem.clear();
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  for (const k of ['deskStudyTick', 'deskStudyGate', 'deskStudySnap', 'deskStudyBuy', 'deskAutopsyTick', 'deskStudyRun', 'deskStudyIdle']) assert.equal(typeof e[k], 'function', k);
  const src = read('app/js/desk.js');
  assert.match(src, /deskStudyGate\?\.\(m, now/); assert.match(src, /sg\?\.no/); assert.match(src, /sg\?\.strict/);
  assert.ok(src.indexOf('deskStudyGate?.(') < src.indexOf('if (!cf.ok) return null;'), '관문은 합의 판단 앞');
  assert.match(src, /\.\.\.\(sn \? \{ sn \} : \{\}\)/); assert.match(src, /deskStudyBuy\?\.\(r\.pos, sn\)/);
  assert.ok(src.includes("this.deskNo(m, now) || this.codeNo?.(m, now, 'desk')"), '관문 그대로');
  // 쉴 때만
  e.busy = true; assert.equal(e.deskStudyIdle(), false); e.busy = false; e.codeIn = { m: 'x' }; assert.equal(e.deskStudyIdle(), false); e.codeIn = null;
  // 오답노트 한 바퀴: 산 때 표시 → 판 거래 → 부검 줄
  e.deskStudyBuy({ id: 'p1' }, { at: NOW - 3600e3, m: 'KRW-X', lv: 1, tk: ['tt'], sx: [] });
  const J = await import('../../app/js/journal.js');
  assert.equal(e.deskAutopsyTick(NOW), 0, '판 거래 없음');
  J.logTrade({ via: 'desk', pid: 'p1', at: new Date(NOW - 30 * 60e3).toISOString(), market: 'KRW-X', pct: -0.8, pnl: -800, why: '시간 청산', entry: 100, mode: 'paper' });
  assert.equal(e.deskAutopsyTick(NOW), 1);
  const a = e.dsb.aut.at(-1); assert.equal(a.pid, 'p1'); assert.equal(a.main, 'vol'); assert.deepEqual(a.tk, ['tt']); assert.equal(e.dsb.snaps.p1, undefined, '표시는 지움');
  // 손절은 20분 동안 꼬리인지 봄
  e.deskStudyBuy({ id: 'p2' }, { at: NOW - 600e3, m: 'KRW-Y', tk: ['tt'], sx: [] });
  J.logTrade({ via: 'desk', pid: 'p2', at: new Date(NOW - 60e3).toISOString(), market: 'KRW-Y', pct: -1.1, pnl: -1100, why: '손절', entry: 100, mode: 'paper' });
  assert.equal(e.deskAutopsyTick(NOW), 0, '20분 기다림'); assert.equal(e.dsb.watch.length, 1);
  e.prices = { 'KRW-Y': 100.3 }; e.dsbAutAt = NOW; e.deskStudyTick(NOW + 5e3);
  assert.equal(e.deskAutopsyTick(NOW + SB_WICK), 1); assert.equal(e.dsb.aut.at(-1).main, 'wick', '판 뒤 산 값 위로 → 꼬리 손절');
  // 실전 관문: 시험대만 있으면 가족 그대로
  e.dsb.items = Object.fromEntries(D.SB_ITEMS.map(x => [x.id, { id: x.id, st: 'test' }]));
  const f = { A: true, B: true, C: false, D: false, E: true, F: true, G: false }, fv = { A: ['bo'], B: ['B'], C: [], D: [], E: ['E'], G: [] };
  const g = e.deskStudyGate('KRW-X', NOW, { f, fv, TF: { A: [], D: [], E: [] }, FL: [], c: {}, ask: 100, sp: 0.05 });
  assert.deepEqual(g.f, f); assert.equal(g.no, ''); assert.equal(g.strict, 0);
  // 공부 한 바퀴 (받아 둔 봉을 직접 넘김 · 쉴 때만 · 결과 저장)
  e.ph = () => ({ phase: 'trade' }); e.deskOn = () => true; e.cfg.deskMode = 'auto';
  const q = []; const p = e.deskStudyRun(NOW, { coins: ['KRW-A'], bars: { 'KRW-A': { S5: series(13) } }, sched: (fn) => q.push(fn), idle: () => true });
  while (!q.length) await new Promise(r => setTimeout(r, 0));
  while (q.length) { q.shift()(); await new Promise(r => setTimeout(r, 0)); }
  const done = await p; assert.ok(done && done.n === D.SB_ITEMS.length, '처음엔 모두 시험');
  assert.ok(e.dsb.runAt === NOW && e.dsb.lastRun.trades > 0);
  assert.ok(Object.values(e.dsb.items).every(it => ['test', 'half', 'bench'].includes(it.st)));
});
test('📦 서비스 워커 목록 · README', () => {
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/deskstudy.js'") && sw.includes("'js/deskstudy2.js'"));
  assert.match(read('app/README.md'), /v215 유진 공부 순환/);
});
