// 🧪 v207 운 거르기: 앞학습·뒤시험(시간 순 · 경계 빼기 · 쌓아 가며) · 이웃값 · 합친 판정 · 자료로 켜지는 장치마다 걸기 · 매일 다시 검사 · 현황판 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/robust.js');
const U = await import('../../app/js/setups.js');
const TF = await import('../../app/js/setupstf.js');
const CG = await import('../../app/js/confgate.js');
const BA = await import('../../app/js/btcalt.js');
const FT = await import('../../app/js/fulltest.js');
const RC = await import('../../app/js/rbcheck.js');
const V = await import('../../app/js/v204.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const H = 3600e3, T0 = Date.UTC(2026, 10, 1);
// 결정적 잡음 (같은 입력 → 같은 답)
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; })();
const rows = (n, f) => Array.from({ length: n }, (_, i) => ({ t: T0 + i * 2 * H, net: f(i) }));
const reset = () => { mem.clear(); R.rbReset(); };

test('① 앞학습·뒤시험: 시간 순서(섞지 않음) · 뒤 30% · 통과/실패/표본 부족 · 이유 글', () => {
  // 꾸준히 + → 통과
  const good = rows(100, () => 0.2 + rnd() * 0.4);
  const v = R.wfTest(good); assert.equal(v.st, 'ok', v.why); assert.equal(v.oos.n, 30); assert.ok(v.is.n >= 60 && v.is.n <= 70);
  // 순서를 섞어 넣어도 같은 답 (시각으로 정렬)
  assert.deepEqual(R.wfTest(good.slice().reverse()), v);
  // 앞에서만 벌고 뒤는 잃음(운 좋은 한 구간) → 실패
  const luck = rows(100, i => (i < 70 ? 0.6 : -0.1) + rnd() * 0.2);
  const l = R.wfTest(luck); assert.equal(l.st, 'fail'); assert.match(l.why, /^뒤 -0\.\d+% ≤ 0$/);
  // 전체 평균은 + 여도 실패
  assert.ok(luck.reduce((s, r) => s + r.net, 0) > 0);
  // 뒤가 겨우 + (t 작음) → 실패
  const weak = rows(100, i => (i < 70 ? 0.3 + (i % 2 ? 0.1 : -0.1) : 0.02 + (i % 2 ? 1 : -1)));
  const wk = R.wfTest(weak); assert.equal(wk.st, 'fail'); assert.match(wk.why, /^뒤 t 0\.\d+ < 1 \(운일 수 있음\)$/);
  // 뒤가 앞의 30% 미만이고 표준오차 1배 밖 → 실패
  const decay = rows(300, i => (i < 210 ? 1 : 0.15) + rnd() * 0.1);
  const d = R.wfTest(decay); assert.equal(d.st, 'fail'); assert.match(d.why, /많이 나쁨/);
  // 표본 부족 → few (예전 그대로)
  const f = R.wfTest(rows(30, () => 0.5)); assert.equal(f.st, 'few'); assert.match(f.why, /표본 30\/40/);
  assert.equal(R.wfTest([]).st, 'few');
});

test('① 경계 빼기(앞 줄 결과가 뒤와 겹치지 않게) · 48시간 같은 자르기(cut) · 쌓아 가며 시험(200줄↑)', () => {
  // 10분 간격 줄 → 경계 앞 60분(6줄)은 앞 표본에서 빠짐
  const r = Array.from({ length: 100 }, (_, i) => ({ t: T0 + i * 10 * 60e3, net: 0.3 + rnd() * 0.2 }));
  const a = R.wfTest(r), b = R.wfTest(r, { embargoMs: 0 });
  assert.equal(b.is.n - a.is.n, 5, `경계 빼기 ${a.is.n} vs ${b.is.n}`); assert.equal(a.oos.n, b.oos.n);
  // cut: 이 시각 뒤 줄은 안 씀
  const c = R.wfTest(r, { cut: r[59].t }); assert.equal(c.n, 60);
  // 쌓아 가며: 200줄↑ · 가운데 한 구간만 나빠도 3/4 는 통과
  const big = rows(400, i => (i >= 160 && i < 240 ? -0.2 : 0.3) + rnd() * 0.2);
  const k = R.wfTest(big); assert.equal(k.kf.k, 4); assert.equal(k.kf.pos, 3); assert.equal(k.st, 'ok', k.why);
  // 두 구간이 나쁘면 실패
  const big2 = rows(400, i => (i >= 80 && i < 240 ? -0.2 : 0.3) + rnd() * 0.2);
  const k2 = R.wfTest(big2); assert.equal(k2.st, 'fail'); assert.match(k2.why, /쌓아 가며 시험 2\/4/);
});

test('② 이웃값: 4개 중 3개↑ + · 가운데값 ≥ 고른 값 절반 · 표본 부족', () => {
  assert.equal(R.plateauTest(0.3, [0.25, 0.2, 0.28, -0.05]).st, 'ok');
  assert.equal(R.plateauTest(0.3, [0.25, -0.2, 0.28, -0.05]).st, 'fail');
  const sp = R.plateauTest(0.6, [0.1, 0.12, 0.2, 0.15]); assert.equal(sp.st, 'fail'); assert.match(sp.why, /절반/); // 뾰족한 봉우리
  assert.equal(R.plateauTest(0.3, [0.25, 0.2]).st, 'few');
  assert.equal(R.plateauTest(0.3, [{ m: 0.2, n: 30 }, { m: 0.2, n: 30 }, { m: 0.3, n: 30 }, { m: 0.1, n: 30 }]).st, 'ok');
  assert.equal(R.plateauTest(-0.1, [0.25, 0.2, 0.28, 0.1]).st, 'fail');
});

test('③ 합친 판정 {ok, wf:{is,oos,n}, plateau:{vals}, why} · 배지 글', () => {
  const good = rows(120, () => 0.25 + rnd() * 0.3);
  const v = R.verdict(good, { nb: [0.2, 0.22, 0.24, 0.18], center: 0.25 });
  assert.equal(v.ok, true); assert.ok(v.wf.is.m > 0 && v.wf.oos.m > 0 && v.wf.n === 120); assert.deepEqual(v.plateau.vals, [0.2, 0.22, 0.24, 0.18]);
  assert.equal(v.badge, '🧪 앞학습·뒤시험 ✓ · 이웃값 ✓');
  const p = R.verdict(good, { nb: [0.05, -0.1, 0.01, -0.2], center: 0.25 }); assert.equal(p.st, 'fail'); assert.equal(p.badge, '🧪 앞학습·뒤시험 ✓ · 이웃값 ✗');
  assert.equal(R.verdict(good).badge, '🧪 앞학습·뒤시험 ✓');
  assert.equal(R.verdict(rows(10, () => 1)).badge, '🧪 표본 부족');
  assert.match(R.verdict(rows(10, () => 1)).why, /^표본 부족/);
});

test('④ 시간 칸(코인×자리 작게 저장): 최근 30% · 가운데 30% · 오래된 40% · 합치기 · 칸으로 앞학습·뒤시험', () => {
  const end = 1000, span = 1000;
  assert.deepEqual([R.binOf(0, end, span), R.binOf(399, end, span), R.binOf(400, end, span), R.binOf(699, end, span), R.binOf(700, end, span), R.binOf(1000, end, span), R.binOf(-500, end, span)], [0, 0, 1, 1, 2, 2, 0]);
  let a = null; for (let t = 0; t < 1000; t += 5) a = R.binAdd(a, t, end, span, 0.2 + (t % 3) * 0.1);
  assert.equal(a.length, 9); assert.equal(a[0] + a[3] + a[6], 200);
  const m = R.binMerge(a, a); assert.equal(m[0], 2 * a[0]);
  const v = R.verdict(R.binAggs(m)); assert.equal(v.st, 'ok', v.why); assert.equal(v.wf.oos.n, 2 * a[6]);
  // 최근 칸만 − → 실패
  let b = null; for (let t = 0; t < 1000; t += 5) b = R.binAdd(b, t, end, span, t >= 700 ? -0.1 + (t % 3) * 0.01 : 0.3 + (t % 3) * 0.1);
  assert.equal(R.verdict(R.binAggs(b)).st, 'fail');
});

// 가짜 봉 (v195 시험과 같은 모양)
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const B0 = Date.parse('2026-12-01T00:00:00+09:00');
const bars = spec => spec.map(([o, h, l, c, v], i) => ({ t: kst(B0 + i * 5 * 60e3), open: o, high: h, low: l, close: c, value: v }));
const K = (o, h, l, c, v = 100) => [o, h, l, c, v];
const trend = (n, p0, drift, v = 100, wig = 0.15) => { const out = []; let p = p0; for (let i = 0; i < n; i++) { const o = p, c = p * (1 + drift / 100 + (wig / 100) * Math.sin(i * 1.7)); out.push([o, Math.max(o, c) * 1.001, Math.min(o, c) * 0.999, c, v]); p = c; } return out; };
const osc = (n, lo, hi, v = 100) => Array.from({ length: n }, (_, i) => { const p = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(i / 3)), q = lo + (hi - lo) * (0.5 + 0.5 * Math.sin((i + 1) / 3)); return K(p, Math.max(p, q) * 1.0005, Math.min(p, q) * 0.9995, q, v); });
const boSpec = () => { const a = osc(300, 100, 101), L = Math.max(...a.slice(-20).map(x => x[1])); return [...a, K(100.6, L * 1.006, 100.5, L * 1.005, 400), K(L * 1.005, L * 1.006, L * 1.001, L * 1.002, 120), K(L * 1.002, L * 1.003, L * 0.9995, L * 1.0005), K(L * 1.0005, L * 1.005, L, L * 1.0045, 150)]; };

test('⑤ 📐 자리 1년 시험: 같은 거래가 시간 칸(b)에 그대로 · 이웃값(손절 ×0.8/0.9/1.1/1.2) 다시 채점 · 성적 자체는 그대로', async () => {
  const spec = [...trend(200, 100, 0.03, 100, 0.3)];
  for (let r = 0; r < 6; r++) { spec.push(...boSpec().slice(-60).map(x => x.map((v, k) => (k < 4 ? v * (1 + r * 0.01) : v)))); spec.push(...osc(40, 100 + r, 101 + r)); }
  const C = U.colsOf(bars(spec), 5);
  const r0 = await U.backtest(C, 0.18, { yieldEvery: 0 }), rb = { b: {}, nb: {}, span: 90 * 1440 };
  const r1 = await U.backtest(C, 0.18, { yieldEvery: 0, rb });
  assert.deepEqual(r1, r0, '운 거르기 기록을 더해도 성적은 같음');
  const ids = Object.keys(rb.b); assert.ok(ids.length > 0);
  for (const id of ids) { const n = rb.b[id][0] + rb.b[id][3] + rb.b[id][6]; assert.equal(n, r0[id][0], id); }
  for (const [id, z] of Object.entries(rb.nb)) { assert.equal(z.length, 8); assert.ok(!id.includes('@')); assert.ok(z[0] > 0 && z[0] <= r0[id][0]); }
  // suTick 이 r5/r15 를 저장 (원본 글)
  assert.match(read('app/js/setups.js'), /rec\[`r\$\{u\}`\] = \{ b: rb\.b/);
  assert.match(read('app/js/setupstf.js'), /u1, r1: \{ b: rb\.b \}/);
});

const arr = (n, w, sum) => [n, w, sum, Math.max(sum, 0), Math.max(-sum, 0), -1];
const stOf = (id, per, sum) => ({ coins: Object.fromEntries(Array.from({ length: 6 }, (_, k) => [`KRW-C${k}`, { u5: { [id]: arr(per, per / 2, sum), _b: arr(per, per / 2, 0) } }])) });

test('⑥ 📐 자리 믿음: 운 거르기에 걸리면 + 기대를 안 믿음(그림자) · − 기대(안 삼)는 그대로 · 표본 부족·검사 전은 예전 그대로', () => {
  reset();
  const st = stOf('pb', 30, 9); // 평균 +0.3
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').trusted, true, '검사 전 → 예전 그대로');
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:pb': { st: 'fail' } } }); R.rbReset();
  const e = U.evStat(st, 'KRW-C0', 'pb'); assert.ok(e.m > 0); assert.equal(e.trusted, false); assert.equal(e.coinOk, false);
  // − 기대는 그대로 믿음 (안 삼 판단 유지)
  const neg = stOf('sr', 30, -9); S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:sr': { st: 'fail' } } }); R.rbReset();
  const en = U.evStat(neg, 'KRW-C0', 'sr'); assert.ok(en.m < 0); assert.equal(en.trusted, true);
  // 표본 부족 → 예전 그대로
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:pb': { st: 'few' } } }); R.rbReset();
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').trusted, true);
  // 검사 뒤 새로 켜지려는 것(목록에 없음) → 다음 검사까지 막음 · 오래된 검사면 예전 그대로
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: {} }); R.rbReset();
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').trusted, false);
  S.save('robust', { at: Date.now() - 9 * H, src: { su: Date.now() - 9 * H }, strict: { su: 1 }, items: {} }); R.rbReset();
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').trusted, true);
  // 1분·15분봉 이름
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:pb@15m': { st: 'fail' }, 'su:pb': { st: 'ok' } } }); R.rbReset();
  const st15 = { coins: Object.fromEntries(Object.entries(st.coins).map(([m, x]) => [m, { u15: x.u5 }])) };
  assert.equal(TF.evStatU(st15, 'KRW-C0', 'pb', ['u15']).trusted, false);
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').trusted, true);
  reset();
});

test('⑦ 매일 다시 검사: 코인별 시간 칸 합침 · 켜진 것이 걸리면 "🧪 운일 수 있어 다시 그림자로" · 다시 통과하면 다시 씀 · 보유는 안 건드림', async () => {
  reset();
  const mk = (good) => { const coins = {}; for (let c = 0; c < 6; c++) { let b = null; const end = 90 * 1440; for (let i = 0; i < 40; i++) { const t = i * (end / 40); b = R.binAdd(b, t, end, end, (good || t < end * 0.7 ? 0.3 : -0.2) + ((i * 7 + c) % 5) * 0.05); } coins[`KRW-C${c}`] = { r5: { b: { pb: b }, nb: { pb: [40, 10, 40, 11, 40, 12, 40, 9] } } }; } return { coins }; };
  const ok = RC.suItems(mk(true), { coins: {} }); assert.equal(ok.length, 1); assert.equal(ok[0].key, 'su:pb'); assert.equal(ok[0].v.st, 'ok', ok[0].v.why); assert.equal(ok[0].v.badge, '🧪 앞학습·뒤시험 ✓ · 이웃값 ✓');
  const bad = RC.suItems(mk(false), { coins: {} }); assert.equal(bad[0].v.st, 'fail');
  // 표본 아래(코인 5개·100번 미만)는 판정 안 함 (켜지지도 않는 것)
  const small = mk(true); for (const k of Object.keys(small.coins).slice(2)) delete small.coins[k]; assert.equal(RC.suItems(small, { coins: {} }).length, 0);
  // 엔진: 켜짐 → 실패 → 다시 통과
  const logs = [], says = [];
  const e = { ...RC.methods, log: t => logs.push(t), ui: { say: (w, t) => says.push(t) }, st: { positions: [{ market: 'KRW-C0', qty: 1 }] } };
  const run = async (st, now) => { const r = RC.rbApply({ su: RC.suItems(st, { coins: {} }) }, now); return r; };
  await run(mk(true), T0); assert.equal(R.rbStatus('su:pb'), 'ok');
  const r2 = await run(mk(false), T0 + 7 * H); assert.equal(r2.down.length, 1); assert.equal(R.rbStatus('su:pb'), 'fail'); assert.equal(R.rbBlocked('su:pb'), true);
  const r3 = await run(mk(true), T0 + 14 * H); assert.equal(r3.up.length, 1); assert.equal(R.rbBlocked('su:pb'), false);
  // rbRun 글 (가짜 저장으로)
  S.save('setupStats', mk(false)); R.rbReset(); S.save('robust', { at: 1, items: { 'su:pb': { st: 'ok', on: true } }, src: {} }); R.rbReset();
  const out = await e.rbRun(Date.now()); assert.equal(out.down.length, 1);
  assert.ok(logs.some(t => t.startsWith('🧪 운일 수 있어 다시 그림자로: 📐 📈 눌림 반등')), logs.join('\n')); assert.ok(logs[0].includes('보유·매도는 그대로'));
  assert.deepEqual(e.st.positions, [{ market: 'KRW-C0', qty: 1 }]);
  assert.ok(Number.isFinite(R.rbState().ms));
  // 6시간·날짜 바뀜 때만 · 회의 중엔 안 함
  assert.equal(e.rbTick(Date.now()), null, '방금 검사 → 안 함');
  assert.equal({ ...e, busy: true }.rbTick(Date.now() + 7 * H), null, '회의 중');
  reset();
});

test('⑧ ⚡ 차트 신호 · 🔬 수빈 규칙 · 🎚 새 식 · 🚀 제안 · 📊 추천 · 🎚💪 문턱 맞춤 에 걸림', () => {
  reset();
  // ⚡ 1분봉 신호 줄 (시각 있음) → 판정 · 코드 매수 대신 즉시 회의
  const e = []; for (let i = 0; i < 150; i++) e.push([29000000 + i * 30, 0, Math.round((i < 105 ? 300 : -200) + (i % 4) * 20), 1]);
  const st = { u1: Object.fromEntries(Array.from({ length: 6 }, (_, c) => [`KRW-C${c}`, { e: e.filter((_, i) => i % 6 === c) }])), u5: {} };
  const cs = RC.csItems(st); assert.equal(cs[0].key, 'cs:1:bo'); assert.equal(cs[0].v.st, 'fail');
  const src = read('app/js/chartsig.js'); assert.match(src, /if \(route === 'code' && rbBlocked\(`cs:\$\{s\.tf\}:\$\{s\.k\}`\)\) route = 'meet';/);
  assert.match(src, /u5\[m\] = \{ a: aggOf\(evs\), at: now, n: S\.n, v: 2, w \}/);
  // 🔬 채택된 살 규칙만
  const rs = RC.rsItems({ list: [{ id: 'rs:1', ko: 'A', stage: 'proven', side: 'buy', sh: rows(60, () => 0.3).map(r => ({ t: r.t / 60e3, net: r.net + rnd() * 0.1 })) }, { id: 'rs:2', stage: 'proven', side: 'avoid', sh: [] }, { id: 'rs:3', stage: 'shadow', side: 'buy', sh: [] }] });
  assert.deepEqual(rs.map(x => [x.key, x.v.st]), [['rs:1', 'ok']]);
  assert.match(read('app/js/research.js'), /if \(rbBlocked\(r\.id\)\) continue;/);
  // 🎚 새 식: 증명 조건을 다 넘어도 뒤 30% 가 − 면 안 바꿈
  const gs = []; for (let i = 0; i < 60; i++) gs.push({ at: T0 + i * H, md: 'dry', cfw: [40, 60, 50], pct: i < 42 ? 0.8 + (i % 3) * 0.1 : -0.05 - (i % 3) * 0.01 });
  const j = CG.cg2Judge([], gs, 'dry'); assert.equal(j.ok, false); assert.match(j.why, /^🧪 운일 수 있음/);
  const gs2 = gs.map((g, i) => ({ ...g, pct: 0.3 + (i % 3) * 0.1 })); const j2 = CG.cg2Judge([], gs2, 'dry'); assert.equal(j2.ok, true); assert.match(j2.why, /^🧪 ✓ · 새 식만 통과/);
  // 매일 검사에 걸린 새 식 → 예전 식
  S.save('confGate2', { dry: { on: true, at: 1 } }); assert.equal(CG.cg2On('dry'), true);
  S.save('robust', { at: Date.now(), items: { 'cg2:dry': { st: 'fail' } }, src: {} }); R.rbReset(); assert.equal(CG.cg2On('dry'), false);
  reset();
  // 🎚 문턱 맞춤: 올리는(조이는) 이동은 운 거르기 없이 그대로 (🔧 v207 검토 1 → ⑪ 에서 자세히)
  const day = d => T0 + d * 864e5;
  const tr = []; for (let d = 0; d < 12; d++) for (let k = 0; k < 20; k++) { const cf = 40 + (k % 10) * 5; tr.push({ at: day(d) + k, cf, pct: d < 8 ? (cf - 62) / 20 : -0.3 - (cf - 62) / 200 }); }
  const t = CG.cgTune(tr, 60); assert.ok(t.thr > 60, JSON.stringify(t)); assert.equal(t.rb, undefined);
  // 🚀 제안: 같은 줄을 덜 따라온 폭·베타를 바꿔 골라도 + 여야
  const ba = []; for (let i = 0; i < 80; i++) ba.push({ at: T0 + i * 2 * H, net: 0.2 + (i % 4) * 0.05, gap: 0.3 + (i % 5) * 0.05, beta: 1 + (i % 5) * 0.1 });
  const bv = BA.baRobust(ba); assert.equal(bv.st, 'ok', bv.why); assert.equal(bv.badge, '🧪 앞학습·뒤시험 ✓ · 이웃값 ✓');
  const ba2 = ba.map(r => ({ ...r, net: r.gap >= 0.33 || r.beta >= 1.1 ? -0.3 : 1.5 })); assert.equal(BA.baRobust(ba2).st, 'fail');
  assert.match(BA.baBoardText({ rows: ba, stats: {} }, { style: 'scalp' }), /🧪 앞학습·뒤시험 ✓ · 이웃값 ✓ · ✅ 증명됨/);
  // 📊 추천: 굵은 줄 검사 글
  const sigs = []; for (let i = 0; i < 300; i++) sigs.push({ t: 29000000 + i * 90, m: `KRW-C${i % 7}`, id: 'pb', ev: 0.3, conf: 70, raw: 0.8, sp: 0.8, atr: 1, net: 0.3 + (i % 5) * 0.05, min: 60 });
  const tab = FT.ftTable(sigs); assert.ok(tab.every(x => x.rb && x.rb.st)); const best = tab.slice().sort((a, b) => b.ret - a.ret)[0];
  assert.match(FT.ftRobust(tab, best), /^🧪 굵은 줄 검사: 앞학습·뒤시험 ✓ · 이웃값 ✓ → 참고로 믿을 만함/);
  assert.match(FT.ftCard({ at: T0, coins: 7, days: 9, sigs: 300, rows: tab }), /🧪 굵은 줄 검사/);
  reset();
});

test('⑨ 📋 현황판 줄 · 카드 칩 · 막힘 규칙(표본 부족·검사 전 = 예전 그대로) · 속도(코인 60 × 자리 50 < 100ms)', () => {
  reset();
  assert.equal(R.rbBoardText(), '🧪 운 거르기 (앞학습·뒤시험 · 이웃값): 아직 검사 전');
  S.save('robust', { at: Date.now() - 2 * H, ms: 12, items: { 'su:pb': { st: 'ok' }, 'su:bo': { st: 'fail' }, 'cs:1:bo': { st: 'few' }, 'su:sr': { st: 'fail', on: false } }, src: {} }); R.rbReset();
  assert.equal(R.rbBoardText(), '🧪 운 거르기 (앞학습·뒤시험 · 이웃값): 통과 1 · 그림자로 1 · 표본 부족 1 · 2시간 전 검사 (12ms)');
  assert.equal(R.rbChip('su:'), '🧪 운 거르기: 통과 1 · 그림자로 1 · 표본 부족 0');
  assert.equal(R.rbChip('rs:'), '');
  assert.equal(R.rbBlocked('cs:1:bo'), false, '표본 부족 → 예전 그대로');
  assert.equal(R.rbBlocked('cs:5:sq'), false, '엄격 표시 없음 → 예전 그대로');
  // 엄격 막기는 칸 있는 코인 80%↑ 일 때만 (판 바뀐 직후 가뭄 방지)
  const half = { coins: { A: { r5: { b: {} } }, B: { u5: {} } } }, full = { coins: { A: { r5: { b: {} } } } };
  assert.deepEqual(RC.rbStrictNow(half, { coins: {} }, { u5: {} }), { su: 0, cs: 1, rs: 1 });
  assert.deepEqual(RC.rbStrictNow(full, { coins: {} }, { u5: { X: { a: {} } } }), { su: 1, cs: 0, rs: 1 });
  // v204 현황판 줄에 나옴
  const ls = V.methods.v204Lines.call({ cfg: {}, gridG: () => ({}), gridInfo: () => ({}), baG: () => ({ rows: [], stats: {} }), paceInfo: () => ({}), llm: null });
  assert.ok(ls.some(t => t.startsWith('🧪 운 거르기')), ls.join('\n'));
  // 속도: 하루 검사가 틱을 안 늦춤 (이미 쌓인 칸만 더함)
  const coins = {}; for (let c = 0; c < 60; c++) { const b = {}; for (let k = 0; k < 50; k++) { let a = null; for (let i = 0; i < 30; i++) a = R.binAdd(a, i * 4000, 129600, 129600, 0.1 + ((i + k + c) % 7) * 0.03); b[`x${k}`] = a; } coins[`KRW-C${c}`] = { r5: { b } }; }
  const t0 = performance.now(); const it = RC.suItems({ coins }, { coins: {} }); const ms = performance.now() - t0;
  assert.equal(it.length, 50); assert.ok(ms < 100, `${ms}ms`);
  reset();
});

test('⑩ 연결: 엔진 틱 · 서비스 워커 · 백업 빼기 · 안전 장치 안 건드림 · README', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /import \{ methods as rbMethods \} from '\.\/rbcheck\.js';/); assert.match(eng, /Object\.assign\(Engine\.prototype, rbMethods\);/);
  assert.match(eng, /if \(!this\.busy\) \{ try \{ this\.rbTick\?\.\(\)\?\.catch\?\.\(\(\) => \{\}\); \}/);
  const sw = read('app/sw.js'); for (const f of ['js/robust.js', 'js/rbcheck.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.match(read('app/js/backup.js'), /'robust'\]\);/);
  // 운 거르기는 + 를 믿는 길만 끔 (손절·한도·브레이크·거부권·매수 잠금 코드는 이 기능이 안 읽음)
  for (const f of ['app/js/robust.js', 'app/js/rbcheck.js']) { const s = read(f); for (const w of ['stopPct =', 'breaker', 'hardVeto', 'kill =', 'positions.splice', 'sell(']) assert.ok(!s.includes(w), `${f}: ${w}`); }
  const rd = read('app/README.md'); assert.match(rd, /## 🧪 v207 운 거르기/); assert.match(rd, /앞학습·뒤시험/); assert.match(rd, /이웃값/);
});

// ── 🔧 v207 검토 (2b0f76b) 고친 것 ──────────────────────────────────────────
const TD = d => T0 + d * 864e5, CANDS = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85];
const cfRows = f => { const tr = []; for (let d = 0; d < 12; d++) for (let k = 0; k < 20; k++) { const cf = 40 + (k % 10) * 5; tr.push({ at: TD(d) + k * 60e3, cf, pct: f(d, cf, k) }); } return tr; };

test('⑪ 검토 1·6: 문턱 맞춤 — 올리는 이동은 그대로 · 내리는 이동만 앞 70% 로 고른 문턱을 뒤 30% 에서 시험', () => {
  // 1. 모든 문턱이 손해인 장 → 60 → 75 로 그대로 올림 (매수 잠금 약하게 안 함)
  const loss = cfRows((d, cf, k) => (cf - 62) / 50 - 0.6 + (k % 3) * 0.02 + (d % 2) * 0.01);
  const t = CG.cgTune(loss, 60); assert.ok(t.table[60].avg < 0 && t.table[75].avg < 0); assert.equal(t.thr, 75); assert.equal(t.rb, undefined);
  // 💪 기대 문턱도 같은 tuneBy (올림은 그대로)
  assert.match(read('app/js/confgate.js'), /if \(thr < cur && !o\.noRb\)/);
  // 내리는 이동 · 꾸준한 자료 → 앞에서 고른 문턱도 같음 → 통과 → 옮김
  const steady = cfRows((d, cf, k) => 0.6 - (cf - 40) / 100 + (k % 3) * 0.05 + (d % 2) * 0.03);
  const s = CG.cgTune(steady, 75); assert.equal(s.thr, 50); assert.equal(s.rb.st, 'ok', s.rb.why); assert.match(s.rb.why, /^앞에서 고른 50 → 뒤 \+/);
  // 6. 고른 자료로 시험 안 함: 앞 70% 로 고른 40 이 뒤 30% 에서 − → 실패 (전체로 고른 값은 시험에 안 씀)
  const luck = cfRows((d, cf, k) => (d < 8 ? 0.8 - (cf - 40) / 100 : (cf >= 75 ? 0.3 : -0.4)) + (k % 3) * 0.05);
  const pick = xs => CG.tuneBy(xs, CANDS, 75, r => r.cf, { ...CG.CG, noRb: 1 }).best, tab = CG.tuneBy(luck, CANDS, 75, r => r.cf, { ...CG.CG, noRb: 1 }).table;
  const v = R.tuneCheck(luck, CANDS, 50, tab, r => r.cf, { pick }); assert.equal(v.st, 'fail'); assert.equal(v.wf.Tis, 40); assert.match(v.why, /^앞에서 고른 40 → 뒤 -0\.\d+% ≤ 0/);
  let seen = 0; R.tuneCheck(luck, CANDS, 50, tab, r => r.cf, { pick: xs => { seen = Math.max(...xs.map(r => r.at)); return 40; } });
  assert.ok(seen < TD(8.5), '고를 때는 앞 70% 줄만 봄');
  // 앞에서 고른 문턱과 1칸 넘게 다르면 실패 · 앞에서 못 고르거나 줄이 적으면 표본 부족(예전 그대로)
  assert.match(R.tuneCheck(steady, CANDS, 60, tab, r => r.cf, { pick: () => 40 }).why, /1칸 넘게 다름/);
  assert.equal(R.tuneCheck(steady.slice(0, 20), CANDS, 50, tab, r => r.cf, { pick }).st, 'few');
  assert.equal(R.tuneCheck(steady, CANDS, 50, tab, r => r.cf, { pick: () => null }).st, 'few');
});

test('⑫ 검토 2: 그림자로 간 📐 자리는 새 자리처럼 (가점 0 · 빈자리 안 채움 · 뒤로)', () => {
  reset();
  const st = stOf('pb', 30, 9);
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:pb': { st: 'fail' } } }); R.rbReset();
  const e = U.evStat(st, 'KRW-C0', 'pb'); assert.equal(e.trusted, false); assert.equal(e.rb, 1);
  S.save('robust', { at: Date.now(), src: { su: Date.now() }, strict: { su: 1 }, items: { 'su:pb': { st: 'ok' } } }); R.rbReset();
  assert.equal(U.evStat(st, 'KRW-C0', 'pb').rb, undefined);
  // 점수 칸: 성적 없는 예전 자리는 +0.3×세기 · 그림자로 간 자리는 0
  assert.ok(U.partOf({ id: 'pb', ev: null, strength: 1 }) > 0); assert.equal(U.partOf({ id: 'pb', ev: null, strength: 1, rb: 1 }), 0);
  // 후보: 빈자리를 안 채움 (시완 장면 기대 + 면 예전처럼)
  const a = { market: 'A', su: { id: 'pb', ev: null, rb: 1 } }, b = { market: 'B', su: { id: 'pb', ev: null } }, c = { market: 'C', su: { id: 'pb', ev: null, rb: 1 }, sim: { knn: { n: 9, ev: 0.2 } } };
  assert.deepEqual(U.suPick([], [a, b, c], 5, 0.15).map(x => x.market), ['A', 'B', 'C']); // 🔧 v226.8 후보는 자리로 안 거름
  const src = read('app/js/setups.js');
  assert.match(src, /y: e\.y, \.\.\.\(e\.rb \? \{ rb: 1 \} : \{\}\)/); assert.match(src, /const newU = x => \(x\.ev == null && \(NEW_IDS\.includes\(x\.id\) \|\| x\.rb\) \? 1 : 0\);/);
  reset();
});

test('⑬ 검토 3: 엄격 막기는 처음 본 뒤 한 번의 검사까지만 · evStat 기준으로 믿는데 칸이 없으면 표본 부족 판정', () => {
  reset();
  const now = Date.now();
  S.save('robust', { at: now - H, src: { su: now - H }, strict: { su: 1 }, items: {} }); R.rbReset();
  assert.equal(R.rbBlocked('su:pb', now), true, '처음 봄 → 다음 검사까지 막음');
  assert.ok(Number.isFinite(R.rbState().seen['su:pb']));
  assert.equal(R.rbBlocked('su:pb', now + 60e3), true);
  RC.rbApply({ su: [] }, now + 2 * H, R.rbState(), { su: 1 }); // 다음 검사가 돌았는데도 목록에 없음
  assert.equal(R.rbBlocked('su:pb', now + 2 * H + 60e3), false, '영구 막기 아님');
  // 판정이 생기면 seen 지움
  R.rbState().seen = { 'su:x': now }; RC.rbApply({ su: [{ key: 'su:x', ko: 'x', on: true, v: { st: 'ok' } }] }, now + 3 * H, R.rbState(), { su: 1 }); assert.equal(R.rbState().seen['su:x'], undefined);
  // 칸 없는 코인뿐이어도 u5 로 코인 5개·100번↑ → 'few' 판정 (막지 않음)
  const st = stOf('pb', 30, 9); const it = RC.suItems(st, { coins: {} }); assert.deepEqual(it.map(x => [x.key, x.v.st]), [['su:pb', 'few']]);
  RC.rbApply({ su: it }, now + 4 * H, R.rbState(), { su: 1 }); assert.equal(R.rbBlocked('su:pb', now + 4 * H), false);
  // ⚡ 5분봉도: 칸(w) 없는데 evOf 성적(a)이 믿을 만하면 few
  const u5 = Object.fromEntries(Array.from({ length: 6 }, (_, c) => [`KRW-C${c}`, { a: { bo: [30, 15, 3, 5, 2, 0] } }]));
  assert.deepEqual(RC.csItems({ u1: {}, u5 }).map(x => [x.key, x.v.st]), [['cs:5:bo', 'few']]);
  reset();
});

test('⑭ 검토 4·5·7: 🎚 새 식 켠 뒤 실제 거래도 다시 검사 · 🔬 30줄부터 판정 · ⚡ 같은 분 신호는 한 줄', () => {
  // 4. 그림자 30줄(좋음, 앞) + 켠 뒤 실제 거래 40건(손해, 뒤) → 실패
  const gs = Array.from({ length: 30 }, (_, i) => ({ at: T0 + i * H, md: 'dry', cfw: [40, 60, 50], pct: 0.4 + (i % 3) * 0.05 }));
  const trs = Array.from({ length: 40 }, (_, i) => ({ opened: new Date(T0 + (40 + i) * H).toISOString(), mode: 'dry', cfw: [40, 60, 50], pct: -0.3 + (i % 3) * 0.05 }));
  const ok = RC.cg2Items({ dry: { on: true } }, gs, []); assert.equal(ok[0].v.st, 'few', '그림자만 30줄 → 표본 부족');
  const bad = RC.cg2Items({ dry: { on: true } }, gs, trs); assert.equal(bad[0].v.st, 'fail'); assert.equal(bad[0].v.wf.n, 70);
  // 예전 식으로도 통과한 거래·손 거래·다른 모드는 안 넣음
  const other = trs.map(t => ({ ...t, cfw: [55, 60, 50] })).concat(trs.map(t => ({ ...t, mode: 'live' })));
  assert.equal(RC.cg2Items({ dry: { on: true } }, gs, other)[0].v.wf.n, 30);
  // 5. 🔬 채택(30줄) 순간에도 판정이 나옴
  const sh = Array.from({ length: 30 }, (_, i) => ({ t: (T0 + i * 2 * H) / 60e3, net: 0.3 + (i % 3) * 0.05 }));
  assert.equal(RC.rsItems({ list: [{ id: 'rs:9', stage: 'proven', side: 'buy', sh }] })[0].v.st, 'ok');
  const shBad = sh.map((z, i) => ({ ...z, net: i < 21 ? 0.5 : -0.2 }));
  assert.equal(RC.rsItems({ list: [{ id: 'rs:9', stage: 'proven', side: 'buy', sh: shBad }] })[0].v.st, 'fail');
  // 7. 같은 분 6코인 신호 → 한 줄 (n = 서로 다른 분 수)
  const e = []; for (let i = 0; i < 30; i++) e.push([29000000 + i * 30, 0, 300 + (i % 4) * 20, 1]);
  const st = { u1: Object.fromEntries(Array.from({ length: 6 }, (_, c) => [`KRW-C${c}`, { e }])), u5: {} };
  const cs = RC.csItems(st); assert.equal(cs[0].key, 'cs:1:bo'); assert.equal(cs[0].v.st, 'few'); assert.equal(cs[0].v.wf.n, 30, '180줄이 아니라 30분');
});

test('⑮ 검토 8·9: 15분봉 늦게 본 자리 칸 안 저장 · 처음부터 실패는 "다시 그림자로" 아님 · 보여 주기 판정은 개수에서 뺌', async () => {
  assert.match(read('app/js/setups.js'), /if \(rb && !rb\.noLag\) rbPut\(rb, k, S, i, w\.net\);/);
  assert.match(read('app/js/setups.js'), /\.\.\.\(u === 15 \? \{ noLag: 1 \} : \{\}\)/);
  reset();
  const now = Date.now(), f = { key: 'su:pb', ko: 'pb', on: true, v: { st: 'fail', why: 'x' } };
  assert.equal(RC.rbApply({ su: [f] }, now).down.length, 0, '켜진 적 없음');
  RC.rbApply({ su: [{ ...f, v: { st: 'ok' } }] }, now + H); assert.equal(RC.rbApply({ su: [f] }, now + 2 * H).down.length, 1);
  RC.rbApply({ su: [{ ...f, v: { st: 'few' } }] }, now + 3 * H); assert.equal(RC.rbApply({ su: [f] }, now + 4 * H).down.length, 1, '표본 부족(켜져 쓰이던 것) → 실패');
  // 보여 주기 판정 (문턱 맞춤 · 제안 · 추천) → on:false · 개수에 안 셈
  S.save('confGate', { thr: 60, n: 40, rb: { st: 'fail', why: 'x' } });
  const mi = RC.miscItems(); assert.ok(mi.length >= 1 && mi.every(x => x.on === false));
  const r = RC.rbApply({ tune: mi.filter(x => x.key.startsWith('tune:')) }, now + 5 * H); assert.equal(r.down.length, 0);
  assert.equal(R.rbCounts(R.rbState(), 'tune:').fail, 0);
  reset();
});
