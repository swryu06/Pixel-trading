// 🎯⏳🔍 v206: 확신도 눈금(그림자 → 증명 → 되돌림) · 아깝게 떨어진 코인 한 봉 더 보기 · 확신도가 깎인 이유
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const CC = await import('../../app/js/confcal.js');
const CW = await import('../../app/js/confwhy.js');
const NM = await import('../../app/js/nearmiss.js');
const CG = await import('../../app/js/confgate.js');
const V6 = await import('../../app/js/v196.js');
const V206 = await import('../../app/js/v206.js');
const U = await import('../../app/js/setups.js');
const J = await import('../../app/js/journal.js');
const FN = await import('../../app/js/funnel.js');
const CB = await import('../../app/js/codebuy.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-01T10:00:00+09:00');
const day = i => T0 + i * 86400e3;

// 줄 만들기: 확신도 cf 에서 pct (n개 · 날짜 돌림)
const rows = (cf, pct, n, d0 = 0) => Array.from({ length: n }, (_, i) => ({ at: day(d0 + (i % 7)) + i * 1000, cf, pct: typeof pct === 'function' ? pct(i) : pct }));

test('🎯 ① 칸 맞추기: 단조(PAV) · 작은 칸은 전체 평균 쪽으로 · 눈금 0점 → 문턱 차이 d (±10)', () => {
  assert.deepEqual(CC.pav([1, 3, 2, 4], [1, 1, 1, 1]), [1, 2.5, 2.5, 4]);
  assert.deepEqual(CC.pav([3, 2, 1], [1, 1, 1]), [2, 2, 2]);
  const xs = [...rows(50, -0.3, 30), ...rows(55, 0.2, 30), ...rows(60, 0.1, 30), ...rows(70, 0.4, 30)];
  const f = CC.calFit(xs);
  for (let i = 1; i < f.bins.length; i++) assert.ok(f.bins[i].ev >= f.bins[i - 1].ev - 1e-9, '단조');
  assert.equal(f.bins.find(b => b.lo === 50).n, 30);
  assert.ok(f.bins.find(b => b.lo === 50).ev > -0.3, 'min(전체 평균, 0) 쪽으로 당김');
  assert.equal(CC.calShift(f, 60), -5, '55 칸부터 + → 문턱 −5');
  assert.equal(CC.calShift({ bins: [{ lo: 60, ev: -0.1 }] }, 60), 10, '+ 칸이 없으면 가장 엄하게 +10');
  assert.equal(CC.calShift({ bins: [] }, 60), 0);
  const one = CC.calFit(rows(40, 1, 1)); assert.equal(one.bins[0].ev, 0.111, '칸 하나: min(평균, 0)=0 쪽으로 (1×1 + 8×0)/9');
  // 🔧 v206 검토: 문턱 위 실제 거래가 많아도 줄 적은 낮은 칸을 0 위로 끌어올리지 않음
  const lift = CC.calFit([...rows(45, -0.05, 3), ...rows(65, 1, 60)]);
  assert.ok(lift.bins.find(b => b.lo === 45).ev < 0, String(lift.bins[0].ev));
  // 💪 확신도 바닥 45 아래로 x0 를 안 내림
  assert.equal(CC.calShift({ bins: [{ lo: 40, ev: 0.2 }, { lo: 50, ev: 0.3 }] }, 50), -5, 'x0 40 → 바닥 45');
  assert.equal(CC.calShift({ bins: [{ lo: 40, ev: 0.2 }] }, 45), 0);
  assert.deepEqual(CC.calAt(f, 57), { ev: f.bins.find(b => b.lo === 55).ev, w: f.bins.find(b => b.lo === 55).w });
});

test('🎯 ② 판정: 줄 40↑ · 바뀌는 칸 15줄↑ · t ≥ 1.5 · 맞춘 판단 ≥ 원래·≥0 (낮추는 쪽 · 높이는 쪽)', () => {
  const lo = [...rows(55, i => 0.3 + (i % 3) * 0.1, 20), ...rows(60, 0.2, 30), ...rows(45, -0.4, 20)];
  let j = CC.calJudge(lo, 60);
  assert.equal(j.d, -5); assert.equal(j.band.n, 20); assert.equal(j.ok, true, j.why);
  j = CC.calJudge(lo.slice(0, 35), 60); assert.equal(j.ok, false); assert.match(j.why, /채점된 줄 35\/40/);
  j = CC.calJudge([...rows(55, 0.3, 10), ...rows(60, 0.2, 30), ...rows(45, -0.4, 20)], 60); assert.equal(j.ok, false); assert.match(j.why, /바뀌는 칸.*10\/15/);
  j = CC.calJudge([...rows(55, i => (i % 2 ? 1.5 : -1.4), 20), ...rows(60, 0.2, 30), ...rows(45, -0.4, 20)], 60); assert.equal(j.ok, false, '운일 수 있음'); // 평균 +0.05 · 흔들림 큼
  // 높이는 쪽: 60~64 칸이 − (t ≤ −1.5) → 문턱 +5
  const hi = [...rows(60, i => -0.3 - (i % 3) * 0.1, 20), ...rows(65, 0.3, 30), ...rows(50, -0.5, 10)];
  j = CC.calJudge(hi, 60); assert.equal(j.d, 5); assert.equal(j.ok, true, j.why);
  assert.ok(j.a.m >= j.r.m);
});

test('🎯 ②b 검토: 오래된 2/3 로 맞추고 최근 1/3 로 검사 · 앞·뒤 같은 방향 · 날짜 표준오차 · 맞춘 판단 ≥ 원래 + 표준오차', () => {
  const at = (cf, pct, n, d0, nd) => Array.from({ length: n }, (_, i) => ({ at: day(d0 + (i % nd)) + i * 1000, cf, pct: typeof pct === 'function' ? pct(i) : pct }));
  // 앞(1~6일)은 55칸 +, 뒤(7~9일)는 55칸 − → 운 (켜지 않음)
  const flip = [...at(55, i => 0.3 + (i % 3) * 0.1, 18, 0, 6), ...at(55, i => -0.3 - (i % 3) * 0.1, 9, 7, 3), ...at(60, i => 0.2 + (i % 2) * 0.05, 30, 0, 10), ...at(45, -0.4, 15, 0, 10)];
  let j = CC.calJudge(flip, 60); assert.equal(j.d, -5); assert.equal(j.ok, false); assert.match(j.why, /앞 .* 뒤 -/);
  assert.ok(j.bt.days >= 2 && j.bt.n >= 6, '뒤 칸은 날짜별');
  // 낮은 칸이 + 지만 원래 판단보다 못함 → 안 켬
  const worse = [...at(55, i => 0.2 + (i % 3) * 0.05, 24, 0, 10), ...at(60, i => 1 + (i % 2) * 0.1, 30, 0, 10), ...at(45, -0.4, 15, 0, 10)];
  j = CC.calJudge(worse, 60); assert.equal(j.ok, false); assert.match(j.why, /원래 판단/);
  // 날짜가 하루뿐이면 t 0 (모름)
  const oneDay = [...rows(55, i => 0.3 + (i % 3) * 0.1, 20).map(r => ({ ...r, at: T0 + r.at % 1e6 })), ...rows(60, 0.2, 30).map(r => ({ ...r, at: T0 + 1e6 + r.at % 1e6 })), ...rows(45, -0.4, 20).map(r => ({ ...r, at: T0 + r.at % 1e6 }))];
  j = CC.calJudge(oneDay, 60); assert.equal(j.ok, false); assert.equal(CC.dms(oneDay).days, 1);
});

test('🎯 ③ 그림자 → 증명되면 사용 → 맞춘 값 덕분에만 산 거래 20건 평균+SE<0 → 되돌림 · 모드 따로 · 식이 바뀌면 처음부터', () => {
  mem.clear();
  const tr = (cf, pct, n, mode = 'dry') => Array.from({ length: n }, (_, i) => ({ at: new Date(day(i % 7) + i * 1000).toISOString(), opened: new Date(day(i % 7) + i * 1000).toISOString(), mode, cfv: cf, pct: typeof pct === 'function' ? pct(i) : pct, market: 'KRW-A' }));
  const gh = (cf, pct, n, md = 'dry') => Array.from({ length: n }, (_, i) => ({ at: day(i % 7) + i * 1000 + 7, cfv: cf, sim: pct + (i % 3) * 0.1, md }));
  const trades = tr(60, 0.2, 30), ghosts = [...gh(55, 0.3, 20), ...gh(45, -0.4, 20)];
  const now = day(10);
  // 그림자 기록: 판단은 원래 값
  assert.equal(CC.calOf(57, 'dry', 1, 60).on, false);
  let r = CC.calMaybe(trades, ghosts, 'dry', 60, false, now);
  assert.equal(r.on, true, r.why); assert.equal(CC.calOn('dry'), true); assert.equal(CC.calOn('live'), false, '실전은 따로');
  assert.deepEqual(CC.calOf(57, 'dry', 1, 60), { cv: 62, d: -5, on: true, ev: CC.calSt('dry').fit.bins.find(b => b.lo === 55).ev, w: CC.calSt('dry').fit.bins.find(b => b.lo === 55).w });
  assert.equal(CC.calSt('dry').thr, 60); assert.equal(CC.calSt('dry').x0, 55);
  assert.equal(CC.calOf(57, 'dry', 2, 60).on, false, '새 식 값엔 안 씀 (식이 다름)');
  // 🔧 v206 검토: 관문 문턱이 켠 때와 다르면(🌵 완화 55) 이번 판단엔 안 씀 → 겹쳐 세지 않음
  const held = CC.calOf(52, 'dry', 1, 55); assert.equal(held.on, false); assert.equal(held.held, 1);
  assert.match(CC.calLine('dry'), /사용 중: 원래 확신도 55↑면 통과 \(문턱 60 -5점/);
  // 되돌림: 맞춘 값 덕분에만 산 (원래 < 문턱 ≤ 맞춘) 거래 20건이 나쁨
  const after = Array.from({ length: 20 }, (_, i) => ({ at: new Date(now + (i + 1) * 60e3).toISOString(), opened: new Date(now + (i + 1) * 60e3).toISOString(), mode: 'dry', cfv: 57, cfc: [57, 62, 60, 1], pct: -0.5 + (i % 2) * 0.1 }));
  assert.equal(CC.calBack(after.map(t => ({ ...t, cfc: [57, 62, 60, 0] })), 'dry', now).r.n, 0, '눈금을 관문에 안 쓴 거래(직접 결재 등)는 안 셈');
  assert.equal(CC.calBack(after, 'dry', now).back, true);
  assert.equal(CC.calBack(after.slice(0, 19), 'dry', now).back, false, '19건은 아직');
  r = CC.calMaybe([...trades, ...after], ghosts, 'dry', 60, false, now + 3600e3);
  assert.equal(r.changed, true); assert.equal(r.on, false); assert.equal(CC.calOn('dry'), false);
  assert.match(CC.calLine('dry'), /그림자/);
  // 되돌린 뒤엔 그 뒤 줄로만 (예전 줄로 바로 다시 켜지지 않음)
  r = CC.calMaybe([...trades, ...after], ghosts, 'dry', 60, false, now + 7200e3); assert.equal(r.on, false); assert.match(r.why, /채점된 줄 0\/40/);
  assert.equal(CC.calMaybe(trades, ghosts, 'hand', 60), null);
  // 🔧 v206 검토: 켜진 뒤 기본 문턱(자동 맞춤·강도)이 바뀌면 그림자로 · 줄이 10개 늘 때까지 다시 판정 안 함
  mem.clear();
  r = CC.calMaybe(trades, ghosts, 'dry', 60, false, now); assert.equal(r.on, true);
  r = CC.calMaybe(trades, ghosts, 'dry', 65, false, now + 600e3); assert.equal(r.changed, true); assert.equal(r.on, false); assert.match(r.why, /60 → 65/);
  const st1 = CC.calSt('dry'); assert.equal(st1.thr, 65); assert.equal(CC.calOf(60, 'dry', 1, 65).on, false);
  r = CC.calMaybe(trades, ghosts, 'dry', 65, false, now + 1200e3); assert.equal(r.changed, false); assert.equal(CC.calSt('dry').at, st1.at, '줄이 안 늘면 다시 안 봄');
  r = CC.calMaybe(trades, ghosts, 'dry', 60, false, now + 1800e3); assert.equal(CC.calSt('dry').at, st1.at, '문턱이 돌아와도 다시 안 봄 (볼 때마다 운 기회 X)');
  // 💪 바닥: 원래 값이 45 아래면 맞춘 값이 문턱을 넘어도 안 씀
  S.save('confCal', { dry: { on: true, d: -10, sd: -10, thr: 50, f: 1 } });
  assert.equal(CC.calOf(44, 'dry', 1, 50).on, false); assert.equal(CC.calOf(46, 'dry', 1, 50).on, true);
});

test('🎯 ④ 관문 (v196Pre): 그림자면 원래 값으로 판단 · 맞춘 값 옆에 적음(cfd.cal · cc) · 사용 중이면 맞춘 값으로 · 👻 에 cfc', () => {
  mem.clear(); U.RD.clear();
  const said = [], mk = (o = {}) => ({ cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', cgRescue: 'off', maxLossPct: 1.5, buyStrength: 'safe', nearMiss: 'off', ...o }, scalpAuto: true, autoOn: false, ui: { say: (a, t) => said.push(t) }, ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), ...V6.methods, ...V206.methods });
  const res = (o = {}) => ({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: {}, board: [{ market: 'KRW-A', cnK: 3, mtf: 0 }], ip: { P: 1, C: 1 }, ace: { confidence: 78 }, ...o });
  let r = res();
  assert.equal(mk().v196Pre(r, 100), 'lowconf');
  const v = r.cfd.v; assert.ok(v < 60 && v >= 55, String(v));
  assert.deepEqual(r.cfd.cc, [v, v, 60, 0]); assert.equal(r.cfd.cal.on, 0); assert.equal(r.cfd.g, undefined);
  assert.match(r.cfd.why, new RegExp(`^🎚 ${v} \\(문턱 60\\): `));
  // 사용 중 (d −5) → 맞춘 값 v+5 ≥ 60 → 통과
  S.save('confCal', { dry: { on: true, d: -5, sd: -5, thr: 60, f: 1, at: Date.now() } });
  r = res(); assert.equal(mk().v196Pre(r, 100), ''); assert.equal(r.cfd.g, v + 5); assert.deepEqual(r.cfd.cc, [v, v + 5, 60, 1]);
  assert.match(r.cfd.why, new RegExp(`^🎚 ${v + 5} \\(문턱 60\\): .*🎯 눈금 \\+5`), '🔍 머리 숫자 = 칸 몫 합 + 문턱');
  // 🔧 v206 검토: 켠 때 문턱(55)과 지금 관문 문턱(60)이 다르면 이번엔 안 씀
  S.save('confCal', { dry: { on: true, d: -5, sd: -5, thr: 55, f: 1, at: Date.now() } });
  r = res(); assert.equal(mk().v196Pre(r, 100), 'lowconf'); assert.equal(r.cfd.cal.held, 1); assert.equal(r.cfd.cc[3], 0);
  S.save('confCal', { dry: { on: true, d: -5, sd: -5, thr: 60, f: 1, at: Date.now() } });
  r = res(); const m0 = mk(); m0.scalpAuto = false; m0.v196Pre(r, 100); assert.equal(r.cfd.cc[3], 0, '직접 결재(관문 안 씀)는 눈금 덕분이 아님');
  r = res(); assert.equal(mk({ mode: 'live' }).v196Pre(r, 100), 'lowconf', '실전은 따로 (아직 그림자)');
  // 높이는 쪽 (d +10): 원래 값이 통과여도 막음 · 👻 에 원래 값(cfv)과 cfc
  S.save('confCal', { dry: { on: true, d: 10, sd: 10, thr: 60, f: 1, at: Date.now() } }); mem.delete('pt.cfGhost'); mem.delete('cfGhost');
  r = res({ ace: { confidence: 80 }, board: [{ market: 'KRW-A', cnK: 4, mtf: 0 }] });
  assert.equal(mk().v196Pre(r, 100), 'lowconf'); assert.ok(r.cfd.v >= 60 && r.cfd.g === r.cfd.v - 10);
  const g = S.load('cfGhost', []).at(-1); assert.equal(g.cfv, r.cfd.v); assert.deepEqual(g.cfc, [r.cfd.v, r.cfd.v - 10, 60, 1]);
  assert.match(said.at(-1), /원래 \d+ · 🎯 눈금 \+10/);
  // 문턱 학습 줄은 늘 원래 값 (겹쳐 세지 않음)
  assert.equal(CG.cgRows([], [{ ...g, sim: 0.1 }], 'dry')[0]?.cf, r.cfd.v);
  // 엔진: 보유·거래에 cfc 를 넘김
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(p\.cfd\.cc \? \{ cfc: p\.cfd\.cc \} : \{\}\)/); assert.match(eng, /\.\.\.\(pos\.cfc \? \{ cfc: pos\.cfc \} : \{\}\)/);
  assert.match(read('app/js/v196.js'), /calMaybe\(J\.trades\(\), ghosts\(CG\.ghost\), md, bsKnobs\(this\.cfg, \{ now, relax: false \}\)\.conf/);
  assert.match(read('app/js/setups.js'), /calLine\(cfg\.mode \|\| 'dry'\)/, '📐/💪 카드 줄');
});

test('🔍 ⑤ 깎인 이유: 칸마다 몫 합 = 확신도 − 문턱 · 줄 모양 · 오늘 가장 많이 깎은 칸', () => {
  mem.clear();
  const c = CG.confOf({ cnK: 2, ip: { P: 0, C: 1 }, ace: 60, mtf: 2, su: { id: 'pb', ev: 0.1, st: { w: 50 }, strength: 0.8 } });
  const xs = CW.confWhy(c, 65), W = c.parts.reduce((t, p) => t + p.w, 0), raw = c.parts.reduce((t, p) => t + p.w * p.s, 0) / W * 100;
  const all = c.parts.map(p => p.w * (p.s * 100 - 65) / W).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(all - (raw - 65)) < 1e-9, '합 = 확신도 − 문턱');
  assert.ok(xs.every((x, i) => i === 0 || Math.abs(x.d) <= Math.abs(xs[i - 1].d)), '큰 순');
  const line = CW.whyLine(c, 65);
  assert.match(line, new RegExp(`^🎚 ${c.v} \\(문턱 65\\): `)); assert.match(line, /합의 −\d+/); assert.match(line, /차트 \+\d+/);
  assert.equal(line.split(' · ').length <= 4, true);
  assert.equal(CW.whyLine({ v: null }, 60), '');
  // 🔧 v206 검토: 눈금이 켜지면 '🎯 눈금 ±d' 칸 → 칸 몫 합 = 머리 숫자 − 문턱
  const cl = CW.whyLine({ v: c.v + 5, parts: c.parts, cal: 5 }, 65, 10), ds = cl.split(': ')[1].split(' · ').map(x => +x.split(' ').at(-1).replace('−', '-'));
  assert.match(cl, /🎯 눈금 \+5/); assert.ok(Math.abs(ds.reduce((a, b) => a + b, 0) - (c.v + 5 - 65)) <= ds.length * 0.5 + 1e-9, cl);
  assert.doesNotMatch(CW.whyLine({ v: c.v, parts: c.parts, cal: 0 }, 65), /눈금/);
  const now = Date.now();
  CW.whyNote(c, 65, now); CW.whyNote(c, 65, now); CW.whyNote({ v: 90, parts: [{ k: 'ace', s: 1, w: 20 }, { k: 'mtf', s: 0.1, w: 10 }, { k: 'cons', s: 1, w: 15 }] }, 65, now);
  assert.match(CW.whyBoard(now), /^🔍 오늘 확신도를 가장 많이 깎은 칸 \(3건\): 승우 2번 · 차트 1번$/);
  assert.equal(CW.whyNote({ v: 100, parts: [{ k: 'ace', s: 1, w: 20 }] }, 60, now), null, '깎은 칸 없으면 안 셈');
  assert.match(read('app/js/main.js'), /p\.cfd\.why \?/);
});

test('⏳ ⑥ 한 봉 더 보기: 5점 안 · 3개 15분 · 다음 닫힌 5분봉 · 무효선·회의 가격·달아남·빨간 불·가점', () => {
  assert.equal(NM.nmNear(55, 60), true); assert.equal(NM.nmNear(54, 60), false); assert.equal(NM.nmNear(60, 60), false);
  let L = [];
  for (const m of ['A', 'B', 'C', 'D']) L = NM.nmArm(L, { m, at: T0 }, T0);
  assert.deepEqual(L.map(x => x.m), ['B', 'C', 'D'], '3개까지');
  L = NM.nmArm(L, { m: 'C', at: T0 + 60e3 }, T0 + 60e3); assert.deepEqual(L.map(x => x.m), ['B', 'D', 'C'], '같은 코인은 새것');
  assert.deepEqual(NM.nmArm(L, { m: 'E', at: T0 + 16 * 60e3 }, T0 + 16 * 60e3).map(x => x.m), ['E'], '15분 지난 것 뺌');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const at = Date.parse('2026-12-01T10:02:10+09:00'), b0 = Date.parse('2026-12-01T10:00:00+09:00');
  const bars = [0, 1, 2].map(i => ({ t: kst(b0 + i * 300e3), open: 100, high: 101, low: 99.5, close: 100.2 + i }));
  assert.equal(NM.nmBar(bars, at, b0 + 300e3), null, '회의 때 진행 중이던 봉은 안 씀 (🔧 v206 검토)');
  assert.equal(NM.nmBar(bars, at, b0 + 599e3), null, '회의 뒤 새 봉이 아직 안 닫힘');
  assert.equal(NM.nmBar(bars, at, b0 + 600e3).close, 101.2, '회의 뒤 처음 시작한 봉');
  assert.equal(NM.nmDue(at), b0 + 600e3); assert.equal(NM.nmDue(b0 + 299e3), b0 + 600e3, '봉 끝 무렵 회의도 완전히 새 봉');
  const w = { px: 100, sup: 99, v: 57, thr: 60 }, ok = { ask: 100.1, sp: 0.05, spMax: 0.2 };
  const bar = { open: 99.9, close: 100.2 };
  let c = NM.nmCheck(w, bar, ok); assert.equal(c.ok, true); assert.equal(c.bonus, 5); assert.equal(c.v2, 62);
  c = NM.nmCheck(w, { open: 100.3, close: 100.0 }, ok); assert.equal(c.ok, true); assert.equal(c.bonus, 3, '음봉이면 버팀만 +3');
  assert.equal(NM.nmCheck({ ...w, v: 55 }, { open: 100.3, close: 100.0 }, ok).ok, false, '55 + 3 < 60');
  assert.match(NM.nmCheck(w, { open: 100, close: 98.9 }, ok).why, /무효선/);
  assert.match(NM.nmCheck({ ...w, sup: 90 }, { open: 100, close: 99.8 }, ok).why, /회의 가격 −0.15%/);
  assert.match(NM.nmCheck(w, bar, { ...ok, ask: 100.7 }).why, /달아남/);
  assert.match(NM.nmCheck(w, bar, { ...ok, bad: '큰 악재 뉴스: 해킹' }).why, /🚫/);
  assert.match(NM.nmCheck(w, bar, { ...ok, rd: true }).why, /🧨/);
  assert.match(NM.nmCheck(w, bar, { ...ok, sp: 0.3 }).why, /호가 차이/);
  assert.match(NM.nmCheck(w, bar, { ...ok, spr: true }).why, /📏/);
  assert.match(NM.nmCheck(w, bar, { ...ok, blockWhy: '서킷 브레이커' }).why, /🛡/);
  assert.equal(NM.nmCheck(w, null, ok).ok, false);
});

test('⏳ ⑦ 증명(30줄 · 평균>0 · t≥1.5 · 보통 매수보다 못하지 않음) → 실제 매수 · 첫 20건 ×0.5 · 나쁘면 그림자로', () => {
  mem.clear();
  const now = day(20);
  const gs = n => Array.from({ length: n }, (_, i) => ({ at: day(i % 10) + i, md: 'dry', sim: 0.3 + (i % 3) * 0.1, pct: 0.3 + (i % 3) * 0.1 }));
  const meet = Array.from({ length: 20 }, (_, i) => ({ at: new Date(day(i % 10)).toISOString(), mode: 'dry', via: 'meet', pct: 0.1 }));
  assert.match(NM.nmJudge(gs(29), meet, 'dry').why, /29\/30/);
  assert.equal(NM.nmJudge(gs(30), meet, 'dry').ok, true);
  assert.equal(NM.nmJudge(gs(30), meet.map(t => ({ ...t, pct: 1 })), 'dry').ok, false, '보통 매수보다 못함');
  assert.equal(NM.nmJudge(gs(30).map((g, i) => ({ ...g, pct: i % 2 ? 1.2 : -1.1 })), [], 'dry').ok, false, '운');
  assert.equal(NM.nmJudge(gs(30), [], 'live').a.n, 0, '모드 따로');
  let r = NM.nmMaybe(gs(30), meet, 'dry', now); assert.equal(r.on, true); assert.equal(NM.nmOn('dry'), true); assert.equal(NM.nmOn('live'), false);
  const mine = (n, pct) => Array.from({ length: n }, (_, i) => ({ at: new Date(now + (i + 1) * 60e3).toISOString(), opened: new Date(now + (i + 1) * 60e3).toISOString(), mode: 'dry', via: 'nearMiss', pct }));
  assert.equal(NM.nmSizeK(mine(19, 1), 'dry', now), 0.5); assert.equal(NM.nmSizeK(mine(20, 1), 'dry', now), 1); assert.equal(NM.nmSizeK(mine(20, -0.1), 'dry', now), 0.5);
  r = NM.nmMaybe(gs(30), mine(20, -0.4), 'dry', now + 3600e3); assert.equal(r.changed, true); assert.equal(r.on, false); assert.equal(NM.nmOn('dry'), false);
  r = NM.nmMaybe(gs(30), mine(20, -0.4), 'dry', now + 7200e3); assert.equal(r.on, false, '되돌린 뒤엔 그 뒤 줄로만');
  assert.equal(NM.nmMaybe(gs(30), [], 'hand'), null);
});

test('⏳ ⑧ 엔진: 관문에만 막힌 5점 안 후보를 지켜봄 → 다음 봉 버티면 그림자 👻 (증명 전) · 증명 뒤엔 코드 매수 공통 길(codeBuy)', async () => {
  mem.clear(); U.RD.clear();
  const said = [], buys = [], lanes = [];
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const now0 = Date.now(), b0 = Math.floor(now0 / 300e3) * 300e3;
  const e = { cfg: { style: 'scalp', chartScalp: 'off', mode: 'dry', cgRescue: 'off', maxLossPct: 1.5, buyStrength: 'safe', autopsy: false, feePct: 0.04, slippagePct: 0.05 }, scalpAuto: true, autoOn: false, st: { positions: [], day: { trades: 0 } }, ui: { say: (a, t) => said.push(t) }, log: () => {}, ...CB.methods,
    ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), needConf: () => 60, fnLaneHit: (l, k, w) => lanes.push([l, k, w]), block: () => '', ph: () => ({ phase: 'trade' }),
    api: { candles: async () => [0, 1].map(i => ({ candle_date_time_kst: kst(b0 + i * 300e3), opening_price: 99.9, high_price: 100.5, low_price: 99.8, trade_price: 100.2, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })), orderbook: async () => [{ orderbook_units: [{ ask_price: 100.1, bid_price: 100.05, ask_size: 100, bid_size: 100 }] }], warnings: async () => [] },
    codeBuy: async o => { buys.push(o); return { pos: { id: 'x' } }; }, ...V6.methods, ...V206.methods };
  const res = { market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: { stop_price: 99 }, board: [{ market: 'KRW-A', cnK: 3, mtf: 0 }], ip: { P: 1, C: 1 }, ace: { confidence: 78 } };
  assert.equal(e.v196Pre(res, 100, null), 'lowconf');
  assert.equal(e.nmW.length, 1); assert.equal(e.nmW[0].sup, 99); assert.equal(e.nmW[0].v, res.cfd.v);
  assert.deepEqual(lanes[0], ['near', 'sig', undefined]);
  // 멀리 떨어진 것(5점 넘게)·맛보기·가진 코인은 안 봄
  const e2 = { ...e, nmW: [] }; e2.v196Pre({ ...res, ace: { confidence: 78 }, board: [{ market: 'KRW-A', cnK: 0, mtf: -3 }], ip: { P: 0, C: 2 } }, 100, null); assert.equal(e2.nmW.length, 0);
  const e3 = { ...e, nmW: [], needConf: () => 80 }; e3.v196Pre({ ...res }, 100, null); assert.equal(e3.nmW.length, 0, '맛보기 크기였던 것');
  const e4 = { ...e, nmW: [] }; e4.v196Pre({ ...res }, 100, { market: 'KRW-A' }); assert.equal(e4.nmW.length, 0, '가진 코인 추가');
  // 봉이 아직 안 닫힘 → 기다림 (회의 때 진행 중이던 봉이 닫혀도 안 봄)
  e.nmW[0].at = b0 + 10e3;
  assert.equal(await e.nmTick(b0 + 200e3), null); assert.equal(e.nmW.length, 1);
  e.nmAt = 0; assert.equal(await e.nmTick(b0 + 306e3), null); assert.equal(e.nmW.length, 1, '회의 때 진행 중이던 봉');
  // 회의 뒤 새 봉이 닫힘 → 그림자 👻 (증명 전)
  e.nmAt = 0; assert.equal(await e.nmTick(b0 + 606e3), null); assert.equal(e.nmW.length, 0); assert.equal(buys.length, 0);
  const g = S.load('nmGhost', []); assert.equal(g.length, 1); assert.equal(g[0].type, 'nearmiss'); assert.equal(g[0].price, 100.1); assert.equal(g[0].stopPct, 1);
  assert.ok(lanes.some(x => x[0] === 'near' && x[1] === 'pass'));
  // 증명 뒤 → codeBuy (via nearMiss · ×0.5 · 같은 안전 길)
  S.save('nmState', { dry: { on: true, at: Date.now() - 1000 } });
  e.nmW = [{ ...res.cfd && { m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry' } }]; e.nmAt = 0;
  const r = await e.nmTick(b0 + 606e3);
  assert.ok(r?.pos); assert.equal(buys.length, 1); assert.equal(buys[0].via, 'nearMiss'); assert.equal(buys[0].sizeK, 0.5); assert.equal(buys[0].stopPct, 1);
  assert.deepEqual(buys[0].extra({ avg: 100 }, 99).nmv, [57, 5, 60]);
  assert.ok(lanes.some(x => x[0] === 'near' && x[1] === 'buy'));
  // 빨간 불: block() 이면 안 삼
  e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry', k: 0.2 }]; e.nmAt = 0;
  await e.nmTick(b0 + 606e3); assert.equal(buys.length, 2); assert.equal(buys[1].sizeK, 0.2, '🔧 v206 검토: 회의 때 정한 크기 상한 이하');
  e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry' }]; e.nmAt = 0; e.block = () => '서킷 브레이커 제한 단계';
  assert.equal(await e.nmTick(b0 + 606e3), null); assert.equal(buys.length, 2);
  // 코드 매수 공통 길: 엄한 쪽 (회의 중·결재 대기·하루 코드 횟수·손절 폭 상한 1.2%)
  assert.equal(CB.codeStrict('nearMiss'), true);
  assert.equal(FN.FN_LANE.near, '⏳ 아깝게 떨어진 코인'); assert.equal(J.ENTRY_LABEL.nearMiss, '⏳ 아깝게 떨어진 코인');
  assert.match(read('app/js/autopsy.js'), /scoreGhosts\(api, 'nmGhost'/);
  assert.match(read('app/js/engine.js'), /this\.v206Tick\?\.\(\)/);
});

test('⏳ ⑧b 검토: 관문 뒤쪽 점검(다인·수수료)·크기 상한 · 그림자도 실제 매수와 같은 후보만 · 하루 횟수 따로', async () => {
  mem.clear(); U.RD.clear();
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const now0 = Date.now(), b0 = Math.floor(now0 / 300e3) * 300e3, logs = [];
  const mk = (o = {}) => ({ cfg: { style: 'scalp', chartScalp: 'off', mode: 'dry', cgRescue: 'off', maxLossPct: 1.5, buyStrength: 'safe', autopsy: false, feePct: 0.04, slippagePct: 0.05 }, scalpAuto: true, autoOn: false, st: { positions: [], day: { trades: 0 } }, ui: { say: () => {} }, log: t => logs.push(t), ...CB.methods,
    ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), needConf: () => 60, block: () => '', ph: () => ({ phase: 'trade' }),
    api: { candles: async () => [0, 1].map(i => ({ candle_date_time_kst: kst(b0 + i * 300e3), opening_price: 99.9, high_price: 100.5, low_price: 99.8, trade_price: 100.2, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })), orderbook: async () => [{ orderbook_units: [{ ask_price: 100.1, bid_price: 100.05, ask_size: 100, bid_size: 100 }] }], warnings: async () => [] },
    ...V6.methods, ...V206.methods, ...o });
  const res = (o = {}) => ({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: { stop_price: 99 }, board: [{ market: 'KRW-A', cnK: 3, mtf: 0 }], ip: { P: 1, C: 1 }, ace: { confidence: 78 }, ...o });
  // 🔍 증명된 다인이 '안 사기'면 안 지켜봄
  let e = mk({ inspVeto: () => 'N' }); e.v196Pre(res(), 100, null); assert.equal(e.nmW, undefined); assert.match(logs.at(-1), /다인/);
  // 💸 목표가 왕복 비용을 못 넘으면 안 지켜봄
  e = mk({ ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 0.2 }) }); e.v196Pre(res(), 100, null); assert.equal(e.nmW, undefined); assert.match(logs.at(-1), /💸/);
  // 크기 상한: 리스크 팀·승우 ×0.4 · ⭐ 미만 ×0.5 → ×0.2
  e = mk(); e.v196Pre(res({ guard: { size_multiplier: 0.4 } }), 100, null); assert.equal(e.nmW[0].k, 0.2);
  e = mk(); e.v196Pre(res({ guard: { size_multiplier: 3 } }), 100, null); assert.equal(e.nmW[0].k, 0.5, '1을 안 넘음');
  // 그림자: 손절 폭 상한(1.2%) 넘는 후보는 안 적음
  e = mk(); e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 98.5, v: 57, thr: 60, stopPct: 1.5, targetPct: 3, md: 'dry' }];
  await e.nmTick(b0 + 606e3); assert.equal(S.load('nmGhost', []).length, 0); assert.match(S.load('nmLog', []).at(-1).why, /🛑 손절 −1.5% > 한도 1.2%/);
  // 그림자: 결재 대기 중이면 잠깐 기다렸다가(2분) 그래도 막히면 안 적음
  //  🎯 v228.26 코드 길: 다른 코인 결재 대기는 안 막음 (같은 코인 결재 대기만 막음)
  //  🤝 v228.32 같은 코인 결재 대기도 안 막음 (코드 길이 먼저 삼 · 회의 승인은 따로 회의 몫) → 기다리지 않고 바로 적음
  e = mk(); e.st.pending = { market: 'KRW-A' }; e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry' }];
  await e.nmTick(b0 + 606e3); assert.equal(e.nmW.length, 0, '안 기다림'); assert.equal(S.load('nmGhost', []).length, 1, '같은 코인 결재 대기여도 그림자');
  S.save('nmGhost', []);
  e = mk({ buyN: 1 }); e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry' }];
  assert.equal(await e.nmTick(b0 + 606e3), null); assert.equal(e.nmW.length, 1, '회의 결재 주문이 도는 중이면 아직 기다림 (같은 코인 주문 둘 안 냄)');
  assert.equal(CB.methods.codeNo.call(mk({ st: { positions: [], day: { trades: 0 }, pending: { market: 'KRW-B' } } }), 'KRW-A', Date.now(), 'nearMiss'), '', '다른 코인 결재 대기는 안 막음');
  // 자동 매수가 아니어도(결재 모드) 그림자는 적음 (자동 여부만 뺌)
  e = mk({ scalpAuto: false }); e.nmW = [{ m: 'KRW-A', name: '에이', at: b0 + 10e3, px: 100, sup: 99, v: 57, thr: 60, stopPct: 1, targetPct: 2, md: 'dry' }];
  await e.nmTick(b0 + 606e3); assert.equal(S.load('nmGhost', []).length, 1);
  // 하루 횟수 따로: 🔁·🆕 횟수를 다 써도 ⏳ 는 됨 · ⏳ 횟수를 다 쓰면 ⏳ 만 막힘
  e = mk(); e.st.day.code = 4;
  assert.match(e.codeNo('KRW-A', now0, 'reentry'), /🔁·🆕/); assert.equal(e.codeNo('KRW-A', now0, 'nearMiss'), '');
  e.st.day.nm = NM.NM.day; assert.match(e.codeNo('KRW-A', now0, 'nearMiss'), /⏳ 아깝게 떨어진 코인 매수 3번/); e.st.day.code = 0; assert.equal(e.codeNo('KRW-A', now0, 'reentry'), '');
  assert.match(read('app/js/codebuy.js'), /this\.st\.day\[dk\] = Math\.max\(0, \(this\.st\.day\[dk\] \|\| 0\) - 1\)/, '안 사졌으면 그 길 횟수 돌려줌');
});

test('📦 ⑨ 서비스 워커 목록 · README', () => {
  const sw = read('app/sw.js');
  for (const f of ['confcal', 'confwhy', 'nearmiss', 'v206']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(read('README.md') + read('app/README.md'), /v206/);
});

// ── 📏 v206 ④ 수치 근거만 ──
const NGm = await import('../../app/js/numground.js');
const AG = await import('../../app/js/agents.js');
const LL = await import('../../app/js/llm.js');

test('📏 ⑩ 숫자 판정: 근거 ID·지표 이름·봉 단위 숫자는 안 침 · 자료 없음 · 느낌 말', () => {
  assert.equal(NGm.gradeText('RSI14 71로 과열'), 'ok');
  assert.equal(NGm.gradeText('5분 거래대금 3.2배 [T1]'), 'ok');
  assert.equal(NGm.gradeText('자리 pb 최근 30번 +0.4%'), 'ok');
  assert.equal(NGm.gradeText('[T1] [N2] 근거로 상승'), 'bare');
  assert.equal(NGm.gradeText('RSI14 과열이고 EMA20 위'), 'bare');
  assert.equal(NGm.gradeText('5분봉 흐름이 좋아 보임'), 'vague');
  assert.equal(NGm.gradeText('분위기상 오를 듯'), 'vague');
  assert.equal(NGm.gradeText('파생 자료 없음'), 'none');
  assert.equal(NGm.itemGrade({ view: '좋아 보임', evidence: ['거래대금 2.1배'] }), 'ok');
  assert.equal(NGm.itemGrade({ view: '', evidence: [] }), 'bare');
  // 🔧 v206 검토: 붙여 쓴 지표 값 · 한글 숫자는 근거 / 날짜·코인 기호 숫자는 근거 아님
  for (const t of ['RSI71 과열', 'RSI 71 과열', '거래량 세 배', '삼 연속 양봉', '두 번 연속 고점 갱신', '3일 평균 대비 2배']) assert.equal(NGm.gradeText(t), 'ok', t);
  for (const t of ['[N2] 12월 상장 기대감', '2026-12-23 공지', '1INCH 호재', '이번엔 관망', '14시 공지 이후', '12월 23일 발표', 'T1 N2 근거']) assert.equal(NGm.gradeText(t), 'bare', t);
});

test('📏 ⑪ 숫자 없는 + 점수만 0 쪽으로 절반 · 마이너스는 그대로 · 두 번 안 깎음 · 0점은 주장 아님', () => {
  NGm.ngSetLive(true); // v210.1: 깎기는 그림자 기본 → 켠 경우를 시험
  const rep = { items: [
    { market: 'KRW-A', score: 2, view: '느낌이 좋음', evidence: ['좋아 보임'] },
    { market: 'KRW-B', score: 1.5, view: 'RSI14 62', evidence: ['5분 거래대금 2.4배'] },
    { market: 'KRW-C', score: -1, view: '분위기상 약함', evidence: [] },
    { market: 'KRW-D', score: 0, view: '자료 없음', evidence: [] },
  ] };
  const g = NGm.groundRep(rep);
  const by = m => g.rep.items.find(i => i.market === m);
  assert.equal(by('KRW-A').ngS, 1); assert.equal(by('KRW-A').score, 2, '🔧 v206 검토: 원래 점수는 그대로 (학습·비교 기록)'); assert.equal(NGm.ngScore(by('KRW-A')), 1, '합계엔 깎은 값'); assert.equal(by('KRW-A').ng, 'vague');
  assert.equal(by('KRW-B').score, 1.5); assert.equal(NGm.ngScore(by('KRW-B')), 1.5); assert.equal(by('KRW-B').ng, 0);
  assert.equal(by('KRW-C').score, -1); assert.equal(by('KRW-C').ng, 'vague');
  assert.equal(by('KRW-D').ng, undefined);
  assert.equal(g.cut.length, 1);
  const g2 = NGm.groundRep(g.rep); // 재회의·재사용: 그대로
  assert.equal(NGm.ngScore(g2.rep.items.find(i => i.market === 'KRW-A')), 1); assert.equal(g2.cut.length, 0);
  assert.equal(rep.items[0].score, 2, '원래 답은 안 바꿈');
});

test('📏 ⑫ 큰 악재 거부권: 숫자 없어도 그대로 (기록만)', () => {
  const nova = { news: [], items: [{ market: 'KRW-X', score: -2, view: '상장 폐지 공지', evidence: ['거래 지원 종료 공지'] }] };
  const hv0 = U.hardVeto('KRW-X', nova);
  assert.ok(hv0, '원래 거부권');
  const g = NGm.groundRep(nova, i => !!U.hardVeto(i.market, { items: [i] }));
  assert.equal(g.kept.length, 1); assert.equal(g.rep.items[0].score, -2); assert.equal(g.rep.items[0].ngKeep, 1);
  assert.ok(U.hardVeto('KRW-X', g.rep), '거부권 그대로');
});

test('📏 ⑬ 고정 지시문에 규칙 (캐시되는 쪽) · 짧게 · 직원별 비율 기록 · 현황판', () => {
  const ctx = { cfg: { mode: 'dry', schedule: { always: true, flattenMin: 10 }, feePct: 0.04, slippagePct: 0.05 }, window: '', minutesLeft: 60 };
  const sys = AG.preamble('ACE', ctx);
  assert.ok(sys.includes(NGm.NG_PRE));
  const { stat } = LL.splitSystem(sys);
  assert.ok(stat.includes(NGm.NG_PRE), '바뀌는 부분(dyn)이 아님');
  // 🔧 v206 검토: 예전 '숫자 지어내지 마세요' 줄과 합침 (겹치는 말 없이 순증 짧게)
  assert.doesNotMatch(sys, /데이터가 부족하면 부족하다고 말하세요/); assert.equal(sys.split('지어내지 마세요').length, 2);
  assert.ok(NGm.NG_PRE.length - '주어진 데이터에 없는 숫자는 지어내지 마세요. 근거를 말할 때는 [T1], [N2] 같은 근거 ID를 붙이세요. 데이터가 부족하면 부족하다고 말하세요.'.length <= 70, NGm.NG_PRE.length);
  assert.ok(NGm.NG_RULE.length <= 90, NGm.NG_RULE.length);
  // 매도 회의(지훈): 자료 없으면 '점수 중립'이 아니라 계획된 매도 규칙대로
  const ws = AG.preamble('WATCH', ctx); assert.ok(ws.includes(NGm.NG_SELL)); assert.doesNotMatch(ws, /점수는 중립/); assert.match(NGm.NG_SELL, /계획된 매도 규칙대로/);
  for (const f of ['app/js/chief.js', 'app/js/review.js', 'app/js/research.js']) assert.match(read(f), /NG_RULE/);
  S.save('numGround', null);
  const now = T0;
  NGm.ngTrack('TARO', { summary: '오를 듯', items: [{ market: 'KRW-A', score: 1, view: 'RSI14 71', evidence: ['흐름이 좋아 보임', '거래대금 3배'] }] }, '', now);
  NGm.ngTrack('TARO', { items: [{ market: 'KRW-B', score: 1, view: '느낌상 상승', evidence: ['5분 거래대금 2배'] }] }, '', now);
  NGm.ngTrack('BULL', null, '결론 한 줄. 5분 거래대금 3배 [T1]. 분위기상 더 갈 듯.', now);
  const t = NGm.ngToday(now);
  assert.deepEqual([t.TARO.n, t.TARO.ok, t.TARO.vague], [5, 3, 2]); // summary 는 안 셈
  assert.deepEqual([t.BULL.n, t.BULL.ok, t.BULL.vague], [2, 1, 1]);
  NGm.ngCutNote('TARO', 1, 0, now);
  assert.equal(NGm.ngToday(now).TARO.cut, 1);
  assert.match(NGm.ngBoard(x => x, now), /TARO 60%.*\+ 점수 절반 1번/);
  assert.equal(NGm.ngPct('BULL', now), null, '5줄 전엔 안 보임');
  assert.ok(read('app/sw.js').includes("'js/numground.js'"));
});

test('📏 ⑭ 회의: AI 민재가 숫자 없이 준 + 점수는 절반으로 점수판에 · 숫자 있으면 그대로 · ZEN 한 줄 · 실패해도 회의 그대로', async () => {
  NGm.ngSetLive(true);
  const { DEFAULT_SETTINGS } = S;
  const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
  const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
  const llm = { async ask({ who }) {
    let j;
    if (who === 'TARO') j = { summary: 'TARO', items: [{ market: 'KRW-AAA', score: 2, view: '느낌이 좋음', evidence: ['분위기상 상승'] }, { market: 'KRW-BBB', score: 2, view: 'RSI14 62', evidence: ['5분 거래대금 2.4배'] }] };
    else if (who === 'DIANA' || who === 'LEVI') j = { summary: who, items: PICKS.map(p => ({ market: p.market, score: 0, view: '', evidence: [] })) };
    else if (who === 'NOVA') j = { summary: '', mood: '', news: [], items: [] };
    else if (who === 'VIBE') j = { regime: 'risk_off', summary: '', evidence: [] };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = { verdict: 'HOLD', conviction: 50, thesis: '', key_evidence: [], invalidation: '', summary: '', risk_codes: ['sell_pressure'], risk_evidence: '' };
    return { json: j, text: JSON.stringify(j) };
  } };
  const said = [];
  const ctx = { cfg: { ...DEFAULT_SETTINGS, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '' }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65 };
  const r = await AG.runResearch(llm, ctx, { say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] });
  const b = m => r.board.find(x => x.market === m);
  assert.equal(b('KRW-AAA').parts.TARO, 2, '🔧 v206 검토: 기록(parts)은 원래 점수');
  assert.equal(b('KRW-BBB').parts.TARO, 2, '숫자 있으면 그대로');
  assert.ok(Math.abs(b('KRW-BBB').total - b('KRW-AAA').total - 1) < 1e-9, `합계엔 깎은 값 (${b('KRW-AAA').total} vs ${b('KRW-BBB').total})`);
  assert.ok(said.some(([w, t]) => w === 'ZEN' && /📏 숫자 근거 없는 점수: .*에이 2→1/.test(t)));
});

test('📏 ⑮ 검토: 승우 확신도·도현 토론 확신도도 숫자 근거 없으면 50 쪽으로 (낮추기만) · 회의에 붙음', () => {
  NGm.ngSetLive(true); // v210.1: 깎기는 그림자 기본 → 켠 경우를 시험
  // 승우: 이유 글에 숫자 하나도 없음 → 80 → 65
  let g = NGm.aceGround({ decision: 'BUY', confidence: 80, summary: '좋아 보여 삽니다', premortem: '흐름이 꺾이면 실패', risk_evidence: '' });
  assert.equal(g.a.confidence, 65); assert.equal(g.a.conf0, 80); assert.equal(g.cut.to, 65);
  g = NGm.aceGround({ decision: 'BUY', confidence: 80, summary: '삽니다', premortem: '5분 거래대금 1.2배 아래로 꺼지면 실패' }); assert.equal(g.a.confidence, 80); assert.equal(g.cut, null);
  assert.equal(NGm.aceGround({ decision: 'HOLD', confidence: 80, summary: '관망' }).a.confidence, 80, '관망은 그대로');
  assert.equal(NGm.aceGround({ decision: 'BUY', confidence: 40, summary: '삽니다' }).a.confidence, 40, '50 아래는 안 올림');
  assert.equal(NGm.aceGround(g.a).a, g.a, '두 번 안 깎음');
  // 도현: 강혁 문장·도현 근거 중 숫자 없는 비율만큼 (최대 절반)
  const z = { verdict: 'BUY', conviction: 80, thesis: '사는 쪽이 강함', bull_best: '5분 거래대금 3배', key_evidence: [] };
  let gz = NGm.zenGround(z, ['결론입니다. 흐름이 좋아 보임. 거래대금 2.5배 증가.']); // 문장 3개 중 1개 숫자 없음 + 도현 2개 중 1개 → 2/4
  assert.equal(gz.z.conviction, Math.round(50 + 30 * (1 - 0.5 * 0.5))); assert.equal(gz.cut.bare, 50);
  gz = NGm.zenGround({ ...z, thesis: 'RSI14 62 · 거래대금 3배' }, ['결론. 거래대금 2.5배 증가.']); assert.equal(gz.z.conviction, 80); assert.equal(gz.cut, null);
  assert.equal(NGm.zenGround({ ...z, verdict: 'AVOID' }, ['결론. 느낌상 위험.']).z.conviction, 80, '회피·관망은 그대로 (큰 악재 거부권 포함)');
  const ag = read('app/js/agents.js');
  assert.match(ag, /const gA = aceGround\(a\)/); assert.match(ag, /const gZ = zenGround\(z, hist\.filter\(h => h\.who === 'BULL'\)/);
  assert.ok(ag.indexOf('logAce(aceRow(') < ag.indexOf('const gA = aceGround(a)'), '승우 그림자 기록은 원래 답으로');
  assert.match(ag, /const i = \(r\?\.items \|\| \[\]\)\.find\(x => x\.market === m\), v = fin\(ngScore\(i\)/, '합계만 깎은 값'); // ⚖ v228.x 영점: 같은 ngScore 값을 zcIn 이 받음 (그 뒤 영점)
});

test('📏 v210.1 기본은 그림자: 숫자 없어도 점수·확신도 안 깎음 (ngShadow 기록만)', () => {
  NGm.ngSetLive(false);
  const g = NGm.groundRep({ items: [{ market: 'KRW-A', score: 2, view: '느낌이 좋음', evidence: ['좋아 보임'] }] });
  assert.equal(g.cut.length, 0); assert.equal(NGm.ngScore(g.rep.items[0]), 2); assert.equal(g.rep.items[0].ngShadow, 1);
  const a = NGm.aceGround({ decision: 'BUY', confidence: 80, summary: '좋아 보여 삽니다', premortem: '', risk_evidence: '' });
  assert.equal(a.cut, null); assert.equal(a.a.confidence, 80); assert.equal(a.a.ngShadow, 65);
});
