// 🎲 v172 시완 개선: ① 손절 위험 낮은 후보 우대 · ② 장면 찾기 다시 (14일 · 분위기 · 미래 안 봄 · 빠름) · ③ 시완 추천 후보
//  모두 그림자 → 증명(날짜 t · 2번 연속) → 켬 · 우연(차이 없는 세계)에 켜지는 비율 5% 이하 · 카드 · 📸 · 📋 · ⚙ · 서비스 워커
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const U = await import('../../app/js/simup.js');
const C = await import('../../app/js/scene2.js');
const { kitRows } = await import('../../app/js/kit.js');
const { JOBS } = await import('../../app/js/jobs.js');
const { makeBackup } = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const bad = /undefined|NaN|\[object Object\]/;
const reset = () => { mem.clear(); C._resetScene2(); };
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const ms = (d, h, m = 0) => Date.parse(at(d, h, m));
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
const day = (d0, k) => new Date(Date.parse(d0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
// 고정 씨앗 난수 · 정규 분포
const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const gauss = r => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const stopMap = pn => ({ rows: [{ stop: 0.5, pNoise20: pn + 10 }, { stop: 0.7, pNoise20: pn }, { stop: 0.9, pNoise20: Math.max(0, pn - 5) }] });

test('① 흔들림 확률: 고른 손절에 가장 가까운 줄 · 칸 (낮음 <20 · 중간 <35 · 높음) · 점수판 줄 태그', () => {
  assert.equal(U.shakeOf({ stopPct: 0.72, stopMap: stopMap(12) }), 12);
  assert.equal(U.shakeOf({ stopPct: 0.72 }), null);
  assert.equal(U.pnBand(12), 'lo'); assert.equal(U.pnBand(20), 'mi'); assert.equal(U.pnBand(35), 'hi'); assert.equal(U.pnBand(null), null);
  assert.deepEqual(U.teamTag({ sim: { stopPct: 0.7, stopMap: stopMap(18) } }), { pn: 18 });
  assert.deepEqual(U.teamTag(null), {});
  assert.equal(U.lowCell({ pn: 10, total: 1.2, need: 1.5 }), 'lo_n');
  assert.equal(U.lowCell({ pn: 10, total: 0.9, need: 1.5 }), null); // 기준 −0.5 보다 아래
  assert.equal(U.lowCell({ pn: 40, total: 1.6, need: 1.5 }), 'hi_a');
});

const team = (d, h, m, mk, total, xr, pn, need = 1.5) => ({ src: 'TEAM', at: at(d, h, m), market: mk, total, need, needBase: need, xr, pn, sp: 0.7, tp: 1.2, rt: 0.2 });
test('① 하루 요약: 같은 코인 60분 안은 첫 번만 · 닫힌 날만 · 이미 센 날은 다시 안 읽음 · 채점 중인 날에서 멈춤', () => {
  const d1 = '2026-12-01', d2 = '2026-12-02', d3 = '2026-12-03', d4 = '2026-12-04';
  const list = [
    team(d1, 10, 0, 'KRW-Z', 1.2, 1, 10), // 가장 오래된 날 → 건너뜀
    team(d2, 10, 0, 'KRW-A', 1.2, 1, 10), team(d2, 10, 30, 'KRW-A', 1.3, -2, 10), // 30분 뒤 같은 코인 → 빠짐
    team(d2, 11, 0, 'KRW-B', 1.1, 9, 25), // 2.5 로 자름 · 중간
    team(d3, 10, 0, 'KRW-A', 1.2, 0.5, 5),
    team(d4, 10, 0, 'KRW-A', 1.2, null, 5), // 채점 전 → d4 에서 멈춤
  ];
  const now = ms('2026-12-05', 1);
  const R = U.rollLow(list, [], null, now);
  assert.deepEqual(R.days.map(x => x.d), [d2, d3]);
  assert.deepEqual(R.days[0].c.lo_n, [1, 1, 1]); assert.deepEqual(R.days[0].c.mi_n, [1, 2.5, 6.25]);
  assert.equal(R.last, d3);
  // 다시 돌려도 d2·d3 를 또 더하지 않음
  const R2 = U.rollLow([...list, team(d2, 15, 0, 'KRW-C', 1.2, 2, 5)], R.days, R.last, now);
  assert.deepEqual(R2.added, []); assert.deepEqual(R2.days, R.days);
});

// 날짜별 칸 만들기 (모의 세계): f(day, cell, rnd) → 값 · 칸마다 하루 nPer 묶음
const mkDays = (D, cells, nPer, f, seed = 1) => {
  const r = rng(seed), out = [];
  for (let i = 0; i < D; i++) {
    const d = day('2026-01-01', i), c = {}, mkt = gauss(r) * 0.3; // 같은 날 같이 움직임
    for (const k of cells) { const v = [0, 0, 0]; for (let j = 0; j < nPer; j++) { const x = Math.max(-2, Math.min(2.5, f(k, r, mkt))); v[0]++; v[1] += x; v[2] += x * x; } c[k] = v; }
    out.push({ d, c });
  }
  return out;
};
const runLooks = (days, test, from0 = 8) => { let st = {}, opened = false; for (let i = from0; i <= days.length; i++) { const r = U.leverStep(st, days.slice(0, i), test); st = r.st; if (r.change?.kind === 'open') opened = true; } return { opened, st }; };

test('① 증명: 낮음+바로 아래가 + 이고 중간·높음보다 나으면 2번 연속 확인 뒤 켬 · 나쁘면 안 켬 · 켠 뒤 나빠지면 끔', () => {
  const cells = ['lo_n', 'mi_n', 'hi_n', 'lo_a'];
  const good = mkDays(30, cells, 3, (k, r, m) => (k === 'lo_n' ? 0.6 : -0.4) + m * 0.2 + gauss(r) * 0.6, 3);
  const g = runLooks(good, U.lowTest);
  assert.equal(g.opened, true); assert.equal(g.st.on, true);
  const T = U.lowTest(good); assert.equal(T.ok, true); assert.ok(T.chk.t >= T.chk.crit); assert.ok(T.chk.vs > 0);
  // + 지만 중간·높음이 더 좋음 → 안 켬
  const notBetter = mkDays(30, cells, 3, (k, r) => (k === 'lo_n' ? 0.4 : 0.8) + gauss(r) * 0.5, 4);
  assert.equal(runLooks(notBetter, U.lowTest).opened, false);
  // 켠 뒤 새 날짜로 나빠짐 → 2번 연속 bad → 끔
  let st = g.st;
  const worse = [...good, ...mkDays(12, cells, 3, (k, r) => -0.8 + gauss(r) * 0.3, 5).map((x, i) => ({ ...x, d: day('2026-03-01', i) }))];
  let closed = false;
  for (let i = good.length + 1; i <= worse.length; i++) { const r = U.leverStep(st, worse.slice(0, i), U.lowTest); st = r.st; if (r.change?.kind === 'close') closed = true; }
  assert.equal(closed, true); assert.equal(st.on, false);
  // 같은 마지막 날이면 다시 확인 안 함 (같은 자료로 '2번 연속' 안 되게)
  const once = U.leverStep({}, good, U.lowTest), again = U.leverStep(once.st, good, U.lowTest);
  assert.equal(again.st.up, once.st.up);
});

test('🎲 위약 모의: 차이 없는 세계에서 우연히 켜지는 비율 ≤ 5% (①·②·③ · 120일 날마다 확인)', () => {
  const W = 120, D = 120;
  let lo = 0, sc = 0, pk = 0;
  for (let w = 0; w < W; w++) {
    // 진짜 차이 0 · 평균 0 (현실보다 쉬운 세계: 실제 평균은 −0.6%)
    const d1 = mkDays(D, ['lo_n', 'mi_n', 'hi_n'], 3, (k, r, m) => m + gauss(r) * 1.0, 100 + w);
    if (runLooks(d1, U.lowTest).opened) lo++;
    const d2 = mkDays(D, ['n1', 'n2', 'n3'], 12, (k, r, m) => m + gauss(r) * 1.0, 1000 + w);
    if (runLooks(d2, (ds, f) => U.sceneTest(ds, 'n', f)).opened) sc++;
    const d3 = mkDays(D, ['rc', 'np', 'pk'], 5, (k, r, m) => m + gauss(r) * 1.0, 5000 + w);
    if (runLooks(d3, U.pickTest).opened) pk++;
  }
  assert.ok(lo / W <= 0.05, `① ${lo}/${W}`); assert.ok(sc / W <= 0.05, `② ${sc}/${W}`); assert.ok(pk / W <= 0.05, `③ ${pk}/${W}`);
});

test('② 순위 증명: 위 칸이 아래보다 0.2%p↑ · 아래≤가운데≤위 · 칸마다 30묶음↑ · 날짜 t → 켬 / 순서가 뒤집히면 안 켬', () => {
  const good = mkDays(20, ['n1', 'n2', 'n3', 'o1', 'o2', 'o3'], 4, (k, r, m) => ({ n1: -0.6, n2: -0.3, n3: 0.1 })[k] ?? -0.4 + m + gauss(r) * 0.3, 7);
  const T = U.sceneTest(good, 'n'); assert.equal(T.ok, true, JSON.stringify(T.chk)); assert.ok(T.chk.spread >= 0.2); assert.equal(T.chk.mono, true);
  assert.equal(U.sceneTest(good, 'o').ok, false); // 예전 것은 칸 차이 없음
  const flip = mkDays(20, ['n1', 'n2', 'n3'], 4, (k, r) => ({ n1: 0, n2: -0.6, n3: 0.3 })[k] + gauss(r) * 0.3, 8);
  assert.equal(U.sceneTest(flip, 'n').ok, false); // 가운데가 아래보다 낮음 → 단조 아님
  const few = mkDays(6, ['n1', 'n2', 'n3'], 4, (k, r) => ({ n1: -1, n2: 0, n3: 1 })[k] + gauss(r) * 0.1, 9);
  assert.equal(U.sceneTest(few, 'n').ok, false); // 날짜 모자람
  // sceneProven: 새 것은 ⚙ 자동일 때만 'new' · 예전 것 증명은 'old'
  const st = { sc: { new: { on: true }, old: { on: false } } };
  assert.equal(C.sceneProven({ scene2: 'auto' }, st), 'new'); assert.equal(C.sceneProven({ scene2: 'shadow' }, st), null);
  assert.equal(C.sceneProven({ scene2: 'shadow' }, { sc: { new: { on: true }, old: { on: true } } }), 'old');
  assert.equal(C.sceneProven({}, {}), null);
});

test('③ 시완 추천 후보 증명: 나머지보다 확실히 낫고 회의 후보만큼은 → 켬 · 회의 후보보다 못하면 안 켬', () => {
  const good = mkDays(20, ['rc', 'np', 'pk'], 5, (k, r, m) => ({ rc: 0.4, np: -0.5, pk: -0.2 })[k] + m * 0.2 + gauss(r) * 0.4, 11);
  assert.equal(U.pickTest(good).ok, true, JSON.stringify(U.pickTest(good).chk));
  // v172 검사: 나머지·회의 후보보다 낫더라도 추천 자체가 비용 빼고 − 면 안 켬 (실제 숫자: 회의 후보 −0.11% · 나머지 −0.18%)
  const allLose = mkDays(20, ['rc', 'np', 'pk'], 5, (k, r, m) => ({ rc: -0.1, np: -0.6, pk: -0.4 })[k] + m * 0.2 + gauss(r) * 0.4, 13);
  const AL = U.pickTest(allLose); assert.equal(AL.ok, false); assert.ok(AL.chk.vN > 0 && AL.chk.vP > 0 && AL.chk.R.mean < 0);
  // 회의 후보와 비슷한 정도(t < 1)면 안 켬
  const tie = mkDays(20, ['rc', 'np', 'pk'], 5, (k, r, m) => ({ rc: 0.4, np: -0.5, pk: 0.45 })[k] + m * 0.2 + gauss(r) * 0.4, 14);
  assert.equal(U.pickTest(tie).ok, false);
  const worseThanPk = mkDays(20, ['rc', 'np', 'pk'], 5, (k, r, m) => ({ rc: 0.1, np: -0.5, pk: 0.5 })[k] + m + gauss(r) * 0.4, 12);
  assert.equal(U.pickTest(worseThanPk).ok, false);
});

test('②③ 시완 채점 줄 → 날짜 칸: 같은 칸·같은 코인 60분 안은 첫 번만 · 닫힌 날에 늦게 온 줄은 버림 (high-water)', () => {
  const d = '2026-12-10', it = (h, m, mk, xn, o = {}) => ({ at: at(d, h, m), market: mk, xn, picked: false, ...o });
  let { cal, n } = U.calAdd(null, [it(10, 0, 'KRW-A', 1, { kb: [3, 1] }), it(10, 20, 'KRW-A', -1, { kb: [3, 1] }), it(10, 0, 'KRW-B', 0.5, { picked: true }), it(10, 5, 'KRW-C', 0.2, { rc: 1 })], ms(d, 12));
  assert.deepEqual(cal.acc[d].np, [1, 1, 1]); assert.deepEqual(cal.acc[d].o3, [1, 1, 1]); assert.deepEqual(cal.acc[d].n1, [1, 1, 1]);
  assert.deepEqual(cal.acc[d].pk, [1, 0.5, 0.25]); assert.deepEqual(cal.acc[d].rc, [1, 0.2, 0.04]);
  assert.equal(n, 5);
  // 날 끝 + 17시간 전엔 안 닫힘 → 닫힌 뒤엔 그날 줄을 버림
  assert.deepEqual(U.calClose(cal, ms('2026-12-11', 10)), []);
  assert.deepEqual(U.calClose(cal, ms('2026-12-11', 18)), [d]);
  assert.equal(cal.hw, d); assert.equal(cal.days.length, 1);
  ({ cal, n } = U.calAdd(cal, [it(20, 0, 'KRW-Z', 2)], ms('2026-12-11', 19)));
  assert.equal(n, 0); assert.equal(cal.days[0].c.np[0], 1);
});

// 5분봉 만들기 (빗썸 모양 · t = 한국 시각)
const mkBars = (n, t0, seed, drift = 0) => { const r = rng(seed); let p = 100; return Array.from({ length: n }, (_, i) => { const o = p; p *= 1 + gauss(r) * 0.003 + drift; const hi = Math.max(o, p) * (1 + r() * 0.002), lo = Math.min(o, p) * (1 - r() * 0.002); return { t: kst(t0 + i * 300e3), open: o, high: hi, low: lo, close: p, value: 1e8 * (0.5 + r()) }; }); };

test('② 장면 기록: 받은 봉에서 결과가 끝난 장면만 · 코인마다 60분에 1개 · 다시 넣어도 안 겹침 · 14일·6000줄', () => {
  reset();
  const t0 = ms('2026-12-10', 0), n = 600, series = ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E'].map((m, k) => ({ market: m, bars: mkBars(n, t0, 10 + k) })), btc = mkBars(n, t0, 99);
  const now = t0 + n * 300e3;
  const rows = C.sceneAdd([], series, btc, now);
  assert.ok(rows.length > 30);
  const lastClosed = Math.floor((t0 + (n - 2) * 300e3) / 60e3); // 마지막 마감 봉
  for (const r of rows) { assert.equal(r.f.length, C.SC2.nf); assert.ok(r.t + C.SC2.H * 5 <= lastClosed, '결과 창이 받은 봉 안에서 끝남'); assert.ok(Number.isFinite(r.y)); }
  const byM = {}; for (const r of rows) (byM[r.m] ||= []).push(r.t);
  for (const ts of Object.values(byM)) for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= 60);
  const again = C.sceneAdd(rows, series, btc, now);
  assert.equal(again.length, rows.length);
  // 14일 넘은 장면은 버림
  assert.equal(C.sceneAdd(rows, [], btc, now + 15 * 86400e3).length, 0);
  // 저장 · 다시 읽기 (정밀도 같음)
  C.sceneSave(rows); C._resetScene2();
  const back = C.sceneRows();
  assert.equal(back.length, rows.length); assert.deepEqual(Array.from(back[3].f), Array.from(rows[3].f)); assert.equal(back[3].y, rows[3].y);
  assert.ok(S.SHRINK_FLOOR.scene2 > 0);
});

test('② 미래 안 봄: 묻는 때보다 결과 창이 늦게 끝나는 장면은 안 씀 (아주 좋은 결과를 미래에 둬도 예측이 그대로)', () => {
  const f = Float64Array.from({ length: C.SC2.nf }, () => 0), now = ms('2026-12-10', 12), nowMin = Math.floor(now / 60e3);
  const f1 = Float64Array.from(f, () => 0.5);
  const past = Array.from({ length: 60 }, (_, i) => ({ t: nowMin - 200 - i * 60, m: 'X' + (i % 5), f: f1, y: -0.5 }));
  const fut = Array.from({ length: 60 }, (_, i) => ({ t: nowMin - 64 + i, m: 'Y', f, y: 3 })); // 결과 창이 now 뒤에 끝남
  const a = C.sceneQuery(past, { f }, 'KRW-Q', { stopPct: 1, rtPct: 0.2 }, now);
  const b = C.sceneQuery([...past, ...fut].sort((x, y) => x.t - y.t), { f }, 'KRW-Q', { stopPct: 1, rtPct: 0.2 }, now);
  assert.deepEqual(b, a); assert.equal(a.ev, -0.7);
  // 시간이 지나 결과가 끝나면 씀
  const c = C.sceneQuery([...past, ...fut], { f }, 'KRW-Q', { stopPct: 1, rtPct: 0.2 }, now + 200 * 60e3);
  assert.ok(c.ev > a.ev);
  assert.equal(C.sceneQuery(past.slice(0, 5), { f }, 'KRW-Q', { stopPct: 1 }, now), null); // 20개 미만
});

test('② 빠르기: 6000줄에서 후보 하나 < 50ms (폰)', () => {
  const r = rng(5), nowMin = Math.floor(Date.now() / 60e3);
  const rows = Array.from({ length: 6000 }, (_, i) => ({ t: nowMin - 20000 + i * 3, m: 'C' + (i % 60), f: Float64Array.from({ length: C.SC2.nf }, () => Math.round(gauss(r) * 10) / 10), y: gauss(r) }));
  const qs = Array.from({ length: 40 }, () => ({ f: Float64Array.from({ length: C.SC2.nf }, () => gauss(r)) }));
  C.sceneQuery(rows, qs[0], 'KRW-C1', { stopPct: 0.7, rtPct: 0.2 }); // 데우기
  const t = performance.now();
  for (const [i, q] of qs.entries()) assert.ok(C.sceneQuery(rows, q, `KRW-C${i}`, { stopPct: 0.7, rtPct: 0.2 }).n === C.SC2.k);
  const per = (performance.now() - t) / qs.length;
  assert.ok(per < 50, `${per.toFixed(2)}ms`);
  // 장면 하나는 가장 가까운 k개를 정확히 (모두 다 계산한 것과 같음)
  const q = qs[1], W = [1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.8, 0.6, 0.5, 0.5, 0.6];
  const brute = rows.map(x => { let d = 0; for (let j = 0; j < 12; j++) d += W[j] * (q.f[j] - x.f[j]) ** 2; return [x.m === 'C1' ? d * C.SC2.same : d, x.y]; }).sort((a, b) => a[0] - b[0]).slice(0, C.SC2.k);
  const ev = brute.reduce((s, x) => s + x[1] * 0.7 - 0.2, 0) / brute.length;
  assert.ok(Math.abs(C.sceneQuery(rows, q, 'KRW-C1', { stopPct: 0.7, rtPct: 0.2 }).ev - ev) < 2e-3);
});

test('② 스캔: 새 예측(k2) · 순위 칸(kb) · 증명 전엔 점수판 장면 점수(knn)는 예전 것 그대로 · 증명 + ⚙ 자동이면 새 것 (예전 것은 knnOld)', () => {
  reset();
  const t0 = ms('2026-12-10', 0), n = 500, mk = ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D'];
  const series = mk.map((m, k) => ({ market: m, bars: mkBars(n, t0, 20 + k) })), btc = mkBars(n, t0, 98);
  const now = t0 + n * 300e3;
  S.save('scene2Seen', Object.fromEntries(mk.map(m => [m.slice(4), [Math.floor(t0 / 60e3), Math.floor(now / 60e3) - 5]]))); // 오래전부터 본 코인
  const scored = () => mk.map((m, k) => ({ market: m, sim: { scalp: true, stopPct: 0.7, rtPct: 0.2, knn: { n: 60, pWin: 40, ev: -0.1 * k, baseEv: -0.2 } } }));
  const s1 = scored();
  C.sceneStep(series, btc, s1, { scene2: 'auto' }, now);
  assert.ok(s1.every(s => s.sim.k2?.n >= C.SC2.minN)); assert.ok(s1.every(s => !s.sim.knn.v2 && s.sim.knnOld === undefined));
  assert.deepEqual(s1.map(s => s.sim.kb[0]), [3, 2, 1, 1]); // 예전 ev 순서 (−0.3·−0.2 → 아래 칸)
  S.save('simUp', { sc: { new: { on: true } } });
  const s2 = scored();
  C.sceneStep(series, btc, s2, { scene2: 'auto' }, now);
  assert.ok(s2.every(s => s.sim.knn.v2 === 1 && s.sim.knnOld?.n === 60));
  assert.deepEqual(s2.map(s => s.sim.kb[0]), [3, 2, 1, 1]); // 예전 순위 칸은 knnOld 로
  const s3 = scored();
  C.sceneStep(series, btc, s3, { scene2: 'shadow' }, now);
  assert.ok(s3.every(s => !s.sim.knn.v2));
  const s4 = scored(); C.sceneStep(series, btc, s4, { scene2: 'off' }, now);
  assert.ok(s4.every(s => !s.sim.k2 && !s.sim.kb));
  // 시완 채점 기록: 예전 예측(anP·anEv)은 늘 예전 것 · 새 예측 k2 · 순위 칸 · xn
  S.save('simcal', []);
  J.recordSimScalp({ picks: [], sim: s2.map(s => ({ ...s.sim, market: s.market, price: 100, targetPct: 1.2 })) }, at('2026-12-11', 10));
  const r0 = J.simcal()[0];
  assert.equal(r0.anEv, 0); assert.ok(Number.isFinite(r0.k2)); assert.ok(Array.isArray(r0.kb)); assert.equal(r0.xn, null);
});

test('③ 재정렬: 흔들림 낮고 덜 움직인 코인이 위 · 회의 후보 밖 3개 = 추천 · ⚙ 자동 + 증명일 때만 최대 2개 더함', () => {
  reset();
  const c5 = up => [100, 100, 100, 100 * (1 + up / 100)].map(c => ({ close: c }));
  const s = (m, pn, up) => ({ market: m, c5: c5(up), sim: { scalp: true, stopPct: 0.7, atr5: 0.4, stopMap: stopMap(pn) } });
  const mk = () => [s('KRW-P', 40, 2), s('KRW-A', 5, 0), s('KRW-B', 10, 0.1), s('KRW-C', 15, -0.2), s('KRW-D', 30, 1.5), s('KRW-E', 8, 0.05)];
  const cfg = { style: 'scalp', candidates: 3 };
  let sc = mk(); let picks = U.simPick(sc, [sc[0]], cfg);
  assert.equal(picks.length, 1);
  const rc = sc.filter(x => x.sim.rc).map(x => x.market);
  assert.equal(rc.length, 3); assert.ok(!rc.includes('KRW-P') && !rc.includes('KRW-D'));
  assert.ok(sc.every(x => Number.isFinite(x.sim.rr)));
  assert.ok(U.rerank({ pn: 5, mv: 0 }) > U.rerank({ pn: 40, mv: 0 })); assert.ok(U.rerank({ pn: 10, mv: 0 }) > U.rerank({ pn: 10, mv: 2 }));
  S.save('simUp', { pk: { on: true } });
  sc = mk(); picks = U.simPick(sc, [sc[0]], cfg);
  assert.equal(picks.length, 3); assert.equal(picks.filter(p => p.sim.ri).length, 2);
  sc = mk(); assert.equal(U.simPick(sc, [sc[0]], { ...cfg, simPick: 'shadow' }).length, 1);
  sc = mk(); assert.equal(U.simPick(sc, [sc[0]], { ...cfg, simPick: 'off' }).length, 1); assert.ok(sc.every(x => x.sim.rr === undefined));
  sc = mk(); assert.equal(U.simPick(sc, [sc[0]], {}).length, 1); // ⚡스캘핑 아님
  // v172 검사: 회의 후보 수는 그대로 (끝 자리를 바꿈 · 원래 후보 1개는 남김) · 더한 코인은 30분 동안 그대로
  U._resetPick();
  const T0 = Date.parse('2026-12-20T03:00:00Z');
  sc = mk(); picks = U.simPick(sc, [sc[0], sc[4]], { ...cfg, candidates: 2 }, undefined, T0);
  assert.equal(picks.length, 2); assert.equal(picks[0].market, 'KRW-P'); assert.equal(picks.filter(p => p.sim.ri).length, 1);
  const first = picks[1].market;
  sc = mk(); assert.equal(U.simPick(sc, [sc[0]], { ...cfg, candidates: 1 }, undefined, T0).length, 1); // 자리가 없으면 더하지 않음
  U._resetPick();
  sc = mk(); const p1 = U.simPick(sc, [sc[0]], cfg, undefined, T0).filter(p => p.sim.ri).map(p => p.market);
  // 다음 스캔: 재정렬 1등이 바뀌어도 (새 코인이 위로) 30분 안엔 같은 코인
  const mk2 = () => [...mk(), s('KRW-N', 1, -0.5)];
  sc = mk2(); const p2 = U.simPick(sc, [sc[0]], cfg, undefined, T0 + 10 * 60e3).filter(p => p.sim.ri).map(p => p.market);
  assert.deepEqual(p2, p1); assert.ok(sc.find(x => x.market === 'KRW-N').sim.rc === 1);
  sc = mk2(); const p3 = U.simPick(sc, [sc[0]], cfg, undefined, T0 + 31 * 60e3).filter(p => p.sim.ri).map(p => p.market);
  assert.ok(p3.includes('KRW-N'));
  assert.ok(first);
});

test('① 회의에 올리기: 증명 + ⚙ 자동 + 흔들림 낮음 + 기준−0.5~기준 일 때만', () => {
  const snap = { picks: [{ market: 'KRW-A', sim: { stopPct: 0.7, stopMap: stopMap(10) } }, { market: 'KRW-B', sim: { stopPct: 0.7, stopMap: stopMap(30) } }] };
  const on = { lo: { on: true } }, cfg = { style: 'scalp' };
  assert.equal(U.lowLet(cfg, { market: 'KRW-A', total: 1.2 }, 1.5, snap, on), true);
  assert.equal(U.lowLet(cfg, { market: 'KRW-A', total: 0.9 }, 1.5, snap, on), false);
  assert.equal(U.lowLet(cfg, { market: 'KRW-A', total: 1.6 }, 1.5, snap, on), false);
  assert.equal(U.lowLet(cfg, { market: 'KRW-B', total: 1.2 }, 1.5, snap, on), false);
  assert.equal(U.lowLet(cfg, { market: 'KRW-A', total: 1.2 }, 1.5, snap, {}), false);
  assert.equal(U.lowLet({ ...cfg, simLow: 'shadow' }, { market: 'KRW-A', total: 1.2 }, 1.5, snap, on), false);
  // 회의·엔진 연결 (소스): 1순위로만 · 대기 작전 없음 · 크기 ×0.5 한 번
  const AG = read('js/agents.js'), E = read('js/engine.js');
  assert.match(AG, /const over = \[\.\.\.hiUp\(evOrd\(board\.filter\(inMeet\)\)\), \.\.\.board\.filter\(b => !inMeet\(b\) && lrOk\(b\)\)\]/); // 🎯 v179: 회의 후보(관문 열림이면 기대 순) 먼저 · 🎲 lr 은 맨 뒤 // v172 합침: 🌫 회색 구간(열림) 먼저 · 아니면 🎲 lr
  assert.match(AG, /if \(lr && r\) \{ r\.lr = 1; r\.wait = null; \}/);
  assert.match(AG, /if \(c && need != null && c\.total < need \+ CLOSE_MARGIN\)/); // 2순위부터는 기준 위 경계선도 멈춤 → 기준 아래 후보는 1순위로만
  assert.match(E, /if \(res\.lr\) \{ if \(!\(mult < m0\)\) \{ mult \*= 0\.5;/);
  assert.match(E, /if \(res\.lr\) o = \{ \.\.\.o, noWait: true \};/); // 대기 작전으로 안 바꿈 (×0.5 가 작전에 안 따라감)
  assert.match(E, /simLow: \(b, need\) => this\.simLowLet\?\.\(b, need, snap\) \|\| false/);
  assert.match(E, /\.\.\.this\.simUpTeam\?\.\(snap, b\.market\)/);
});

test('②③ 시완 채점: 모든 코인 xn (회의 문턱의 anNet 은 그대로) · 채점된 줄은 한 번만 날짜 칸으로 · 틱 → 카드 · 📸', async () => {
  reset();
  const a0 = at('2026-12-19', 12), t0 = Date.parse(a0);
  J.recordSimScalp({ picks: [{ market: 'KRW-A' }], sim: [
    { market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2, rtPct: 0.2, kb: [1, 3] },
    { market: 'KRW-B', price: 100, stopPct: 1, targetPct: 2, rtPct: 0.2, rc: 1, rr: 0.5 },
  ] }, a0);
  const r0 = J.simcal();
  assert.equal(r0[0].xn, null); assert.equal(r0[0].anNet, undefined); assert.equal(r0[1].rc, 1);
  const k = (i, o, h, l, c) => ({ candle_date_time_kst: kst(t0 + i * 300e3), opening_price: o, high_price: h, low_price: l, trade_price: c });
  const api = { candles: async () => Array.from({ length: 13 }, (_, i) => k(i, 100, 100.3, 99.7, i < 3 ? 100.2 : 99.9)) };
  await J.scoreSimScalp(api, t0 + 70 * 60e3);
  const r1 = J.simcal();
  assert.ok(Math.abs(r1[0].xn - (-0.3)) < 1e-6); assert.equal(r1[0].anNet, undefined);
  const items = J.drainXn();
  assert.equal(items.length, 2); assert.deepEqual(J.drainXn(), []);
  const cfg = { style: 'scalp' };
  let R = U.simUpTick(cfg, t0 + 80 * 60e3, { list: [], items });
  const acc = R.st.cal.acc['2026-12-19'];
  assert.deepEqual(acc.pk, [1, -0.3, 0.09]); assert.deepEqual(acc.rc[0], 1); assert.ok(acc.o1 && acc.n3);
  await J.scoreSimScalp(api, t0 + 90 * 60e3); assert.deepEqual(J.drainXn(), []); // 다시 채점 안 함
  R = U.simUpTick(cfg, t0 + 2 * 86400e3, { list: [], items: [] });
  assert.equal(R.st.cal.hw, '2026-12-19'); assert.equal(R.st.cal.days.length, 1);
  const html = U.simUpCard(cfg, [], t0 + 2 * 86400e3);
  for (const w of ['손절 위험 낮은 후보 우대', '예전 vs 새', '시완 추천 후보', '증명 전']) assert.ok(html.includes(w), w);
  assert.doesNotMatch(html, bad);
  const rows = kitRows({ ...S.DEFAULT_SETTINGS, style: 'scalp' });
  for (const id of ['simlow', 'scene2', 'simpick']) { const r = rows.find(x => x.at(-1) === id); assert.ok(r, id); assert.doesNotMatch(JSON.stringify(r), bad); }
  assert.deepEqual(kitRows({ ...S.DEFAULT_SETTINGS, simLow: 'off' }).find(x => x.at(-1) === 'simlow').slice(1, 3), ['⚙ 끔', '예전대로']);
  // 켜고 끈 글 (시완 한 줄)
  for (const c of [{ lv: 'lo', kind: 'open', B: 9, m: 0.3, t: 4, crit: 3.9, vs: 0.5 }, { lv: 'sc', ver: 'new', kind: 'close', B: 9, m: -0.1 }, { lv: 'pk', kind: 'open', vN: 0.4, vNB: 10, vNt: 4.2, crit: 3.8, vP: 0.1 }]) { const t = U.upText(c); assert.ok(t.startsWith('🎲')); assert.doesNotMatch(t, bad); assert.ok(!t.includes('\n')); }
  // 백업에 들어감 · 키는 안 들어감
  S.save('settings', { ...S.DEFAULT_SETTINGS, claudeKey: 'sk-secret' }); C.sceneSave([{ t: 1, m: 'A', f: new Float64Array(12), y: 0.1 }]);
  const bk = JSON.stringify(makeBackup());
  assert.ok(bk.includes('"simUp"') && bk.includes('"scene2"')); assert.ok(!bk.includes('sk-secret'));
});

test('⚙ · 📋 · 서비스 워커 · README', () => {
  for (const k of ['simLow', 'scene2', 'simPick']) { assert.equal(S.DEFAULT_SETTINGS[k], 'auto'); assert.match(read('index.html'), new RegExp(`<select name="${k}">`)); }
  assert.ok(['simlow', 'scene2', 'simpick'].every(d => JOBS.SIM.devices.includes(d)));
  const sw = read('sw.js');
  assert.match(sw, /^const V = 'pt-v228.277';$/m); assert.match(sw, /'js\/scene2\.js'/); assert.match(sw, /'js\/simup\.js'/);
  const md = read('README.md');
  assert.match(md, /## 🎲 v172 시완 개선/);
  // 박스 돌파: 30건 전엔 표본 부족
  assert.match(read('js/main.js'), /표본 부족/);
});

test('🔗 스캔 한 번 (snapshot · ⚡스캘핑 · 가짜 빗썸): 새 장면 기록이 쌓이고 · 코인마다 k2·kb·rr · 추천 후보 3개 · 증명 전엔 회의 후보 그대로 · 시완 채점 기록에 남음', async () => {
  reset();
  const { snapshot } = await import('../../app/js/market.js');
  const now = Date.now(), MK = ['KRW-BTC', 'KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E', 'KRW-F', 'KRW-G'];
  const P = Object.fromEntries(MK.map((m, i) => [m, m === 'KRW-BTC' ? 140000000 : 100 * (i + 1)]));
  const candles = (m, unit, count, to = '') => {
    const base = P[m] || 100, step = unit === 'day' ? 86400e3 : unit * 60e3, end0 = to ? Date.parse(String(to).replace(' ', 'T').slice(0, 19) + '+09:00') - step : now, end = Math.floor(end0 / step) * step, out = [], sd = MK.indexOf(m) + 1;
    for (let i = count - 1; i >= 0; i--) {
      const t = end - i * step, k = Math.round(t / step), p = base * (1 + 0.006 * Math.sin(k / (2 + sd)) + 0.003 * Math.sin(k * sd / 7));
      out.push({ market: m, candle_date_time_kst: kst(t), opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p });
    }
    return out.reverse();
  };
  const api = {
    markets: async () => MK.map(m => ({ market: m, korean_name: m.slice(4), english_name: m.slice(4) })), warnings: async () => [],
    ticker: async ms => [].concat(ms).flatMap(s => String(s).split(',')).map(m => ({ market: m, trade_price: P[m], signed_change_rate: 0.01, acc_trade_price_24h: 5e10 - MK.indexOf(m) * 1e9, trade_timestamp: now })),
    orderbook: async ms => [].concat(ms).map(m => ({ market: m, orderbook_units: [{ ask_price: P[m] * 1.0004, bid_price: P[m] * 0.9996, ask_size: 10, bid_size: 10 }] })),
    candles: async (m, unit, count, to) => candles(m, unit, count, to),
  };
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
  try {
    const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', favorites: [], coinMode: 'auto', candidates: 2, squeeze: false, fut5: false, mcap: false, chartScalp: 'off' }; // 📐 v195 예전 후보 고르기로 시험
    // 처음 본 코인: 지난 봉 장면은 안 씀 (급등해서 뽑힌 코인의 지난 급등을 거꾸로 배우지 않게)
    await snapshot(api, cfg, () => {}, { hourValue: null });
    assert.equal(C.sceneRows().length, 0);
    reset();
    S.save('scene2Seen', Object.fromEntries(MK.map(m => [m.slice(4), [Math.floor(now / 60e3) - 5 * 1440, Math.floor(now / 60e3) - 5]]))); // 며칠 전부터 본 코인
    const snap = await snapshot(api, cfg, () => {}, { hourValue: null });
    assert.ok(C.sceneRows().length > 100, String(C.sceneRows().length));
    const sims = snap.sim.filter(s => s.scalp);
    assert.ok(sims.length >= 6);
    assert.ok(sims.every(s => s.k2?.n >= C.SC2.minN && Array.isArray(s.kb)), JSON.stringify(sims.map(s => [s.market, s.k2?.n, s.kb])));
    assert.ok(sims.filter(s => Number.isFinite(s.rr)).length >= 6);
    const rc = sims.filter(s => s.rc).map(s => s.market), pk = snap.picks.map(p => p.market);
    assert.equal(rc.length, 3); assert.ok(rc.every(m => !pk.includes(m)));
    assert.equal(snap.picks.length, 2); assert.ok(snap.picks.every(p => !p.sim.ri));
    assert.ok(sims.every(s => !s.knn?.v2)); // 증명 전 → 점수판 장면 점수는 예전 것
    J.recordSimScalp(snap);
    const rows = J.simcal();
    assert.equal(rows.filter(r => r.rc).length, 3); assert.ok(rows.every(r => r.xn === null && Array.isArray(r.kb)));
    // 증명 + ⚙ 자동: 추천 후보 최대 2개가 회의 후보에 (점수판·회의는 그대로 거침)
    S.save('simUp', { pk: { on: true } });
    const snap2 = await snapshot(api, cfg, () => {}, { hourValue: null });
    assert.equal(snap2.picks.length, 2); assert.equal(snap2.picks.filter(p => p.sim.ri).length, 1); // 회의 후보 수(2) 그대로 · 끝 자리를 바꿈
    assert.ok(snap2.picks.every(p => p.ticker && p.book !== undefined)); // 다른 후보처럼 시세·호가가 붙음
  } finally { globalThis.fetch = real; }
});
